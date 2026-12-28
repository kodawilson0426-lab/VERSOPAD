/*
 * OAuth 2.0 authorization-code + PKCE plumbing shared by the Google
 * Drive and Dropbox adapters (stream S10). Original client code over
 * the providers' public REST/OAuth endpoints — no provider SDK is
 * embedded, and NO client id / secret / redirect URI is embedded
 * either: all three arrive via injected config that Jane supplies
 * after registering her own OAuth client (see
 * docs/lanes/S10-cloud-providers.md for the exact console steps).
 *
 * Tokens live in an injected OAuthTokenStore (interface + in-memory
 * implementation for tests/session; production impl is coordinator
 * work backed by Android Keystore, mirroring the S9 CredentialStore
 * pattern). Access tokens are short-lived; refresh happens
 * proactively when the stored expiry has passed and reactively once
 * on an HTTP 401, then the request is retried exactly once.
 */

import {
  CloudSyncError,
  type CloudProviderId,
  type ConnectStart,
  type FetchLike,
} from "./types";

export interface OAuthConfig {
  /**
   * OAuth client id from the provider console, supplied by Jane /
   * coordinator config. Never hardcode a value in source.
   */
  clientId?: string;
  /**
   * Exact redirect URI registered in the provider console (https app
   * link, custom scheme, or http://localhost for desktop testing).
   */
  redirectUri?: string;
  /**
   * Only if the registered client type requires one at the token
   * endpoint (e.g. a Google "Desktop app" client). Supplied via
   * config, never embedded; PKCE public clients (Dropbox, Google
   * Android/iOS clients) leave this unset. A value shipped inside an
   * APK is not secret — prefer a client type that needs none.
   */
  clientSecret?: string;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  /** Epoch ms when the access token expires; null if unknown. */
  expiresAt: number | null;
  scope?: string;
  tokenType?: string;
}

/**
 * Where OAuth tokens live. The production implementation (coordinator
 * lane) must store them in Android Keystore-backed storage via the
 * native bridge — never in localStorage, documents, or sync state.
 */
export interface OAuthTokenStore {
  get(): Promise<OAuthTokens | null>;
  set(tokens: OAuthTokens): Promise<void>;
  clear(): Promise<void>;
}

/** Session-only store for tests and pre-Keystore wiring. Redacted JSON. */
export class InMemoryOAuthTokenStore implements OAuthTokenStore {
  #tokens: OAuthTokens | null = null;

  async get(): Promise<OAuthTokens | null> {
    return this.#tokens ? { ...this.#tokens } : null;
  }

  async set(tokens: OAuthTokens): Promise<void> {
    if (typeof tokens?.accessToken !== "string" || tokens.accessToken.length === 0) {
      throw new Error("OAuthTokens.accessToken must be a non-empty string.");
    }
    this.#tokens = { ...tokens };
  }

  async clear(): Promise<void> {
    this.#tokens = null;
  }

  toJSON(): { hasTokens: boolean } {
    return { hasTokens: this.#tokens !== null };
  }
}

// ---------------------------------------------------------------------------
// PKCE helpers (platform WebCrypto only)
// ---------------------------------------------------------------------------

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomBase64Url(byteLength: number): string {
  const c = globalThis.crypto;
  if (!c || typeof c.getRandomValues !== "function") {
    throw new Error("WebCrypto is not available, so PKCE values cannot be generated here.");
  }
  return base64Url(c.getRandomValues(new Uint8Array(byteLength)));
}

/** RFC 7636 code verifier: 32 random bytes, base64url (43 chars). */
export function generateCodeVerifier(): string {
  return randomBase64Url(32);
}

/** RFC 7636 S256 code challenge for a verifier. */
export async function codeChallengeS256(codeVerifier: string): Promise<string> {
  const c = globalThis.crypto;
  if (!c?.subtle) {
    throw new Error("WebCrypto is not available, so PKCE values cannot be generated here.");
  }
  const digest = await c.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier),
  );
  return base64Url(new Uint8Array(digest));
}

/** CSRF state value for the authorization request. */
export function generateOAuthState(): string {
  return randomBase64Url(24);
}

// ---------------------------------------------------------------------------
// Config validation
// ---------------------------------------------------------------------------

export interface ResolvedOAuthConfig {
  clientId: string;
  redirectUri: string;
  clientSecret?: string;
}

/**
 * Returns the resolved config, or null when clientId/redirectUri are
 * missing/blank (the first-class UNCONFIGURED state — the caller
 * turns that into status().setupNeeded + SETUP_NEEDED errors). A
 * present-but-malformed redirect URI is a hard INVALID_INPUT: it
 * would fail at the provider anyway, and failing locally is clearer.
 */
export function resolveOAuthConfig(
  providerId: CloudProviderId,
  displayName: string,
  config: OAuthConfig | undefined,
): ResolvedOAuthConfig | null {
  const clientId = config?.clientId?.trim();
  const redirectUri = config?.redirectUri?.trim();
  if (!clientId || !redirectUri) return null;
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    throw new CloudSyncError(
      "INVALID_INPUT",
      providerId,
      `The ${displayName} redirect URI in config is not a valid URI. It must exactly match the URI registered in the provider console.`,
    );
  }
  const host = url.hostname.toLowerCase();
  const isLocalhost = host === "localhost" || host === "127.0.0.1" || host === "::1";
  if (url.protocol === "http:" && !isLocalhost) {
    throw new CloudSyncError(
      "INVALID_INPUT",
      providerId,
      `The ${displayName} redirect URI must be https, a custom app scheme, or http://localhost — plain http would expose the authorization code on the network.`,
    );
  }
  if (url.username || url.password) {
    throw new CloudSyncError(
      "INVALID_INPUT",
      providerId,
      `The ${displayName} redirect URI must not contain credentials.`,
    );
  }
  return {
    clientId,
    redirectUri,
    ...(config?.clientSecret ? { clientSecret: config.clientSecret } : {}),
  };
}

// ---------------------------------------------------------------------------
// OAuth session: authorize URL, code exchange, refresh, authorized fetch
// ---------------------------------------------------------------------------

export interface OAuthEndpoints {
  authorizationEndpoint: string;
  tokenEndpoint: string;
  /** Space-separated scopes (least privilege per adapter). */
  scope: string;
  /** Extra authorization-request params (e.g. offline access). */
  extraAuthorizationParams?: Record<string, string>;
  /**
   * Best-effort revocation on disconnect. Receives the fetch + tokens;
   * failures are swallowed by disconnect() — local clearing always
   * happens.
   */
  revoke?: (fetch: FetchLike, tokens: OAuthTokens) => Promise<void>;
}

export interface FetchResponseLike {
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}

export class OAuthSession {
  readonly #providerId: CloudProviderId;
  readonly #displayName: string;
  readonly #config: ResolvedOAuthConfig;
  readonly #endpoints: OAuthEndpoints;
  readonly #tokenStore: OAuthTokenStore;
  readonly #fetch: FetchLike;

  constructor(options: {
    providerId: CloudProviderId;
    displayName: string;
    config: ResolvedOAuthConfig;
    endpoints: OAuthEndpoints;
    tokenStore: OAuthTokenStore;
    fetch: FetchLike;
  }) {
    this.#providerId = options.providerId;
    this.#displayName = options.displayName;
    this.#config = options.config;
    this.#endpoints = options.endpoints;
    this.#tokenStore = options.tokenStore;
    this.#fetch = options.fetch;
  }

  async hasTokens(): Promise<boolean> {
    return (await this.#tokenStore.get()) !== null;
  }

  /** Build the authorization URL + PKCE pair for connect(). */
  async beginAuthorization(): Promise<Extract<ConnectStart, { kind: "oauth" }>> {
    const codeVerifier = generateCodeVerifier();
    const state = generateOAuthState();
    const params = new URLSearchParams({
      response_type: "code",
      client_id: this.#config.clientId,
      redirect_uri: this.#config.redirectUri,
      scope: this.#endpoints.scope,
      code_challenge: await codeChallengeS256(codeVerifier),
      code_challenge_method: "S256",
      state,
      ...(this.#endpoints.extraAuthorizationParams ?? {}),
    });
    return {
      kind: "oauth",
      authorizationUrl: `${this.#endpoints.authorizationEndpoint}?${params.toString()}`,
      codeVerifier,
      state,
    };
  }

  /** Exchange the redirect code for tokens and store them. */
  async completeAuthorization(input: {
    code: string;
    codeVerifier: string;
    state?: string;
    expectedState?: string;
  }): Promise<void> {
    if (
      input.expectedState !== undefined &&
      input.state !== input.expectedState
    ) {
      throw new CloudSyncError(
        "AUTH_FAILED",
        this.#providerId,
        `The ${this.#displayName} sign-in response did not match the request (state mismatch), so it was ignored. Start sign-in again.`,
      );
    }
    if (!input.code || !input.codeVerifier) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        this.#providerId,
        `Completing ${this.#displayName} sign-in needs the authorization code and the PKCE verifier from connect().`,
      );
    }
    const tokens = await this.#tokenRequest({
      grant_type: "authorization_code",
      code: input.code,
      redirect_uri: this.#config.redirectUri,
      code_verifier: input.codeVerifier,
    });
    await this.#tokenStore.set(tokens);
  }

  /** Revoke best-effort, then always clear stored tokens. */
  async disconnect(): Promise<void> {
    const tokens = await this.#tokenStore.get();
    try {
      if (tokens && this.#endpoints.revoke) {
        await this.#endpoints.revoke(this.#fetch, tokens);
      }
    } catch {
      // Revocation is best-effort; local sign-out must not be blocked.
    } finally {
      await this.#tokenStore.clear();
    }
  }

  async #tokenRequest(params: Record<string, string>): Promise<OAuthTokens> {
    const body = new URLSearchParams({
      client_id: this.#config.clientId,
      ...(this.#config.clientSecret
        ? { client_secret: this.#config.clientSecret }
        : {}),
      ...params,
    });
    let response: FetchResponseLike;
    try {
      response = await this.#fetch(this.#endpoints.tokenEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
    } catch {
      throw new CloudSyncError(
        "NETWORK_ERROR",
        this.#providerId,
        `Could not reach ${this.#displayName} to finish sign-in. Check your connection; nothing was synced.`,
      );
    }
    const text = await response.text().catch(() => "");
    let parsed: Record<string, unknown> = {};
    try {
      const value: unknown = JSON.parse(text);
      if (typeof value === "object" && value !== null) {
        parsed = value as Record<string, unknown>;
      }
    } catch {
      // Non-JSON token response: handled by the status check below.
    }
    if (response.status !== 200 || typeof parsed.access_token !== "string") {
      throw new CloudSyncError(
        "AUTH_FAILED",
        this.#providerId,
        `${this.#displayName} sign-in failed (HTTP ${response.status}). Check the OAuth client registration and try again; nothing was synced.`,
        response.status,
      );
    }
    const expiresIn =
      typeof parsed.expires_in === "number" && Number.isFinite(parsed.expires_in)
        ? parsed.expires_in
        : null;
    return {
      accessToken: parsed.access_token,
      ...(typeof parsed.refresh_token === "string"
        ? { refreshToken: parsed.refresh_token }
        : {}),
      expiresAt: expiresIn !== null ? Date.now() + expiresIn * 1000 : null,
      ...(typeof parsed.scope === "string" ? { scope: parsed.scope } : {}),
      ...(typeof parsed.token_type === "string"
        ? { tokenType: parsed.token_type }
        : {}),
    };
  }

  async #refresh(tokens: OAuthTokens): Promise<OAuthTokens> {
    if (!tokens.refreshToken) {
      throw new CloudSyncError(
        "NOT_CONNECTED",
        this.#providerId,
        `Your ${this.#displayName} sign-in has expired. Connect again to sync; nothing was synced.`,
      );
    }
    let refreshed: OAuthTokens;
    try {
      refreshed = await this.#tokenRequest({
        grant_type: "refresh_token",
        refresh_token: tokens.refreshToken,
      });
    } catch (error) {
      // A rejected refresh token means the grant is gone (revoked /
      // expired): clear it so status() stops claiming "connected".
      if (error instanceof CloudSyncError && error.code === "AUTH_FAILED") {
        await this.#tokenStore.clear();
        throw new CloudSyncError(
          "NOT_CONNECTED",
          this.#providerId,
          `Your ${this.#displayName} sign-in is no longer valid. Connect again to sync; nothing was synced.`,
        );
      }
      throw error;
    }
    // Providers may omit refresh_token on refresh: keep the old one.
    const merged: OAuthTokens = {
      ...refreshed,
      refreshToken: refreshed.refreshToken ?? tokens.refreshToken,
    };
    await this.#tokenStore.set(merged);
    return merged;
  }

  async #currentTokens(): Promise<OAuthTokens> {
    const tokens = await this.#tokenStore.get();
    if (!tokens) {
      throw new CloudSyncError(
        "NOT_CONNECTED",
        this.#providerId,
        `Connect your ${this.#displayName} account first. Sync is optional and your library stays on this device until you do.`,
      );
    }
    // Proactive refresh with a 60s safety margin when expiry is known.
    if (tokens.expiresAt !== null && tokens.expiresAt - 60_000 <= Date.now()) {
      return this.#refresh(tokens);
    }
    return tokens;
  }

  /**
   * Authenticated request. On HTTP 401 with a refresh token available,
   * refresh once and retry exactly once; a second 401 (or no refresh
   * token) is AUTH_FAILED. Transport errors are deliberately generic
   * so they cannot embed URLs or tokens.
   */
  async authorizedFetch(
    url: string,
    init: { method: string; headers?: Record<string, string>; body?: string },
  ): Promise<FetchResponseLike> {
    const attempt = async (accessToken: string): Promise<FetchResponseLike> => {
      try {
        return await this.#fetch(url, {
          method: init.method,
          headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(init.headers ?? {}),
          },
          ...(init.body !== undefined ? { body: init.body } : {}),
        });
      } catch {
        throw new CloudSyncError(
          "NETWORK_ERROR",
          this.#providerId,
          `Could not reach ${this.#displayName}. Check your connection; nothing was synced.`,
        );
      }
    };
    const tokens = await this.#currentTokens();
    let response = await attempt(tokens.accessToken);
    if (response.status === 401 && tokens.refreshToken) {
      const refreshed = await this.#refresh(tokens);
      response = await attempt(refreshed.accessToken);
    }
    if (response.status === 401) {
      throw new CloudSyncError(
        "AUTH_FAILED",
        this.#providerId,
        `${this.#displayName} rejected the sign-in (HTTP 401). Disconnect and connect again; nothing was synced.`,
        401,
      );
    }
    return response;
  }
}

/** Resolve the injected fetch or the platform fetch; never fake one. */
export function resolveFetch(
  providerId: CloudProviderId,
  displayName: string,
  injected: FetchLike | undefined,
): FetchLike {
  const transport = injected ?? (globalThis.fetch as unknown as FetchLike | undefined);
  if (typeof transport !== "function") {
    throw new CloudSyncError(
      "NETWORK_ERROR",
      providerId,
      `No network transport is available for ${displayName} sync in this environment.`,
    );
  }
  return transport;
}
