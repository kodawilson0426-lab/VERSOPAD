// Collaboration presence / awareness model (wave 10, lane 4).
//
// Local-first and honest about it: this module is the *model* only.
// It opens no sockets, sends nothing, and persists nothing — presence
// is ephemeral by nature, and a stored "Maya is online" would be a
// fabrication the moment the app closed. A future transport lane can
// carry the wire updates defined here; until one exists and reports
// itself connected, the transport state is "offline" and every
// derived view says so:
//
// - Liveness is derived, never stored. A remote peer is "live" only
//   when the transport is connected AND a heartbeat arrived recently
//   (by the local receive clock) AND the peer has not declared
//   itself offline. Offline, a remembered peer is "last seen …,
//   current status unknown" — never online, never typing.
// - There is no outbox. While offline, outboundUpdate() returns
//   null: stale presence is not queued to be replayed later as if
//   it were current. When a transport connects, it sends the
//   then-current state.
// - Remote updates are untrusted input. parsePresenceUpdate()
//   validates and caps every field; applyRemoteUpdate() drops
//   out-of-order updates (per-session sequence), updates claiming
//   to be the local user, and updates for a session that already
//   left (tombstones), so a delayed packet cannot resurrect a peer.
// - Pure logic, explicit clock: every function takes `now` (epoch
//   ms) so fixtures are exact. No Date.now(), no storage, no UI.

import { CreativeError } from "./core";

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

/** What the (future) transport reports. This module never sets it. */
export type TransportState = "offline" | "connecting" | "connected";

/** Declared by the peer itself; liveness is derived separately. */
export type PresenceStatus = "active" | "idle" | "away" | "offline";

export type PresenceActivity = "typing" | "editing" | "reading" | "idle";

/**
 * Derived freshness of a remote peer:
 * - "live": transport connected and heartbeat recent.
 * - "stale": transport connected but heartbeat aging; may have left.
 * - "expired": no heartbeat for so long the peer is presumed gone.
 * - "unknown": transport offline/connecting — we cannot know, and
 *   the UI must not pretend otherwise.
 * - "self": the local user, present on this device by definition.
 */
export type PresenceFreshness = "self" | "live" | "stale" | "expired" | "unknown";

export interface PresenceSelection {
  /** Caret anchor offset in the document text (direction preserved). */
  anchor: number;
  /** Caret head offset; equal to anchor for a plain caret. */
  head: number;
}

export interface PresenceLocation {
  documentId: string;
  sectionId?: string;
  selection?: PresenceSelection;
}

export interface PresencePeer {
  peerId: string;
  /** One app run of one peer; a restart starts a new session + seq. */
  sessionId: string;
  displayName: string;
  /** #rrggbb, from the palette below unless the peer chose a valid one. */
  color: string;
  isSelf: boolean;
  status: PresenceStatus;
  activity: PresenceActivity;
  location?: PresenceLocation;
  /** When the peer says it made this update (their clock; untrusted). */
  updatedAt: number;
  /** When we received it (our clock; the only basis for freshness). */
  lastSeenAt: number;
  /** When activity last changed, by our clock when known. */
  lastActivityAt: number;
  /** Per-session monotonic sequence of the last applied update. */
  seq: number;
}

export interface PresenceTombstone {
  peerId: string;
  sessionId: string;
  seq: number;
  leftAt: number;
}

export interface PresenceState {
  selfId: string;
  transport: TransportState;
  /** All known peers including self, keyed by peerId. */
  peers: Readonly<Record<string, PresencePeer>>;
  /** Recently departed sessions, so delayed updates stay dead. */
  tombstones: readonly PresenceTombstone[];
}

// ---------------------------------------------------------------------------
// Tunables (exported so the transport/UI lanes share one truth)
// ---------------------------------------------------------------------------

/** Heartbeat cadence a transport should aim for while connected. */
export const HEARTBEAT_INTERVAL_MS = 10_000;
/** No heartbeat for this long (connected) => stale, not live. */
export const STALE_AFTER_MS = 25_000;
/** No heartbeat for this long (connected) => presumed gone, prunable. */
export const EXPIRE_AFTER_MS = 90_000;
/** "Typing" decays unless refreshed; nobody types for a minute straight. */
export const TYPING_TTL_MS = 6_000;
/** No activity for this long => effective status idle, then away. */
export const IDLE_AFTER_MS = 90_000;
export const AWAY_AFTER_MS = 10 * 60_000;

export const MAX_PEERS = 32;
export const MAX_TOMBSTONES = 64;
export const MAX_DISPLAY_NAME_CHARS = 40;
export const MAX_ID_CHARS = 128;
/** Matches the bridge text ceiling (contract: text max 2,000,000 chars). */
export const MAX_SELECTION_OFFSET = 2_000_000;

/**
 * Caret/avatar colors: distinct hues that stay legible on both the
 * graphite and light themes. Assignment is a stable hash of peerId,
 * so a writer keeps their color across sessions and devices without
 * any coordination.
 */
export const PRESENCE_PALETTE: readonly string[] = [
  "#e8a33d", // amber (VersoPad accent family)
  "#4cc2ff", // sky
  "#ff7a93", // rose
  "#7ee08a", // green
  "#c792ff", // violet
  "#ffd166", // gold
  "#4fe3c1", // teal
  "#ff9f68", // coral
  "#8ab6ff", // periwinkle
  "#f28bd4", // pink
  "#b8e356", // lime
  "#6ee7e0", // cyan
];

const STATUSES: readonly PresenceStatus[] = ["active", "idle", "away", "offline"];
const ACTIVITIES: readonly PresenceActivity[] = ["typing", "editing", "reading", "idle"];

// ---------------------------------------------------------------------------
// Identity helpers
// ---------------------------------------------------------------------------

/** FNV-1a hash — stable color assignment without a store. */
function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function colorForPeer(peerId: string): string {
  return PRESENCE_PALETTE[hashString(peerId) % PRESENCE_PALETTE.length];
}

/** "Maya Chen" -> "MC", "koda" -> "K", "" -> "?". */
export function initialsFor(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = [...words[0]][0] ?? "?";
  if (words.length === 1) return first.toUpperCase();
  const last = [...words[words.length - 1]][0] ?? "";
  return (first + last).toUpperCase();
}

/**
 * Clean a display name from any source (local setting or wire):
 * strip control/format characters, collapse whitespace, cap length.
 * Empty after cleaning falls back to "Writer" rather than blank UI.
 */
export function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== "string") return "Writer";
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DISPLAY_NAME_CHARS)
    .trim();
  return cleaned.length > 0 ? cleaned : "Writer";
}

function sanitizeId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  if (id.length === 0 || id.length > MAX_ID_CHARS) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(id)) return null;
  return id;
}

function sanitizeColor(raw: unknown, peerId: string): string {
  if (typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toLowerCase();
  }
  return colorForPeer(peerId);
}

function clampOffset(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(MAX_SELECTION_OFFSET, Math.max(0, Math.floor(value)));
}

function sanitizeSelection(raw: unknown): PresenceSelection | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { anchor, head } = raw as Record<string, unknown>;
  const a = clampOffset(anchor);
  const h = clampOffset(head);
  if (a === null || h === null) return undefined;
  return { anchor: a, head: h };
}

function sanitizeLocation(raw: unknown): PresenceLocation | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const record = raw as Record<string, unknown>;
  const documentId = sanitizeId(record.documentId);
  if (documentId === null) return undefined;
  const location: PresenceLocation = { documentId };
  const sectionId = sanitizeId(record.sectionId);
  if (sectionId !== null) location.sectionId = sectionId;
  const selection = sanitizeSelection(record.selection);
  if (selection !== undefined) location.selection = selection;
  return location;
}

function requireNow(now: number): number {
  if (!Number.isFinite(now)) {
    throw new CreativeError("VALIDATION", "now must be a finite epoch-ms number.");
  }
  return now;
}

// ---------------------------------------------------------------------------
// Wire format (what a future transport would carry; JSON-safe)
// ---------------------------------------------------------------------------

export interface PresenceUpdate {
  peerId: string;
  sessionId: string;
  seq: number;
  displayName: string;
  color: string;
  status: PresenceStatus;
  activity: PresenceActivity;
  location?: PresenceLocation;
  /** Sender's clock. Ordering uses seq; freshness uses receive time. */
  updatedAt: number;
}

/**
 * Validate an untrusted wire update. Returns null for anything that
 * is not a well-formed update — a malformed packet is dropped, never
 * partially applied and never thrown into the caller's receive loop.
 * Unknown extra fields are ignored (forward compatibility).
 */
export function parsePresenceUpdate(raw: unknown): PresenceUpdate | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const peerId = sanitizeId(record.peerId);
  const sessionId = sanitizeId(record.sessionId);
  if (peerId === null || sessionId === null) return null;
  if (typeof record.seq !== "number" || !Number.isFinite(record.seq) || record.seq < 0) {
    return null;
  }
  if (!STATUSES.includes(record.status as PresenceStatus)) return null;
  if (!ACTIVITIES.includes(record.activity as PresenceActivity)) return null;
  const update: PresenceUpdate = {
    peerId,
    sessionId,
    seq: Math.floor(record.seq),
    displayName: sanitizeDisplayName(record.displayName),
    color: sanitizeColor(record.color, peerId),
    status: record.status as PresenceStatus,
    activity: record.activity as PresenceActivity,
    updatedAt:
      typeof record.updatedAt === "number" && Number.isFinite(record.updatedAt)
        ? record.updatedAt
        : 0,
  };
  const location = sanitizeLocation(record.location);
  if (location !== undefined) update.location = location;
  return update;
}

// ---------------------------------------------------------------------------
// State construction and the local (self) peer
// ---------------------------------------------------------------------------

export interface SelfProfile {
  peerId: string;
  sessionId: string;
  displayName: string;
  color?: string;
}

/**
 * A fresh presence state: just the local user, transport offline.
 * That is the truthful starting point on every launch — nobody else
 * is "here" until a transport connects and proves it.
 */
export function createPresenceState(self: SelfProfile, now: number): PresenceState {
  requireNow(now);
  const peerId = sanitizeId(self.peerId);
  const sessionId = sanitizeId(self.sessionId);
  if (peerId === null || sessionId === null) {
    throw new CreativeError("VALIDATION", "self peerId and sessionId must be non-empty ids.");
  }
  const peer: PresencePeer = {
    peerId,
    sessionId,
    displayName: sanitizeDisplayName(self.displayName),
    color: sanitizeColor(self.color, peerId),
    isSelf: true,
    status: "active",
    activity: "reading",
    updatedAt: now,
    lastSeenAt: now,
    lastActivityAt: now,
    seq: 0,
  };
  return { selfId: peerId, transport: "offline", peers: { [peerId]: peer }, tombstones: [] };
}

export function selfPeer(state: PresenceState): PresencePeer {
  return state.peers[state.selfId];
}

function withSelf(state: PresenceState, patch: Partial<PresencePeer>, now: number): PresenceState {
  const self = selfPeer(state);
  const next: PresencePeer = {
    ...self,
    ...patch,
    // Self identity is not patchable through presence updates.
    peerId: self.peerId,
    sessionId: self.sessionId,
    isSelf: true,
    updatedAt: now,
    lastSeenAt: now,
    seq: self.seq + 1,
  };
  return { ...state, peers: { ...state.peers, [self.peerId]: next } };
}

/** Record where the local user is (document/section/caret). */
export function setSelfLocation(
  state: PresenceState,
  location: PresenceLocation | undefined,
  now: number,
): PresenceState {
  requireNow(now);
  const clean = location === undefined ? undefined : sanitizeLocation(location);
  if (location !== undefined && clean === undefined) {
    throw new CreativeError("VALIDATION", "location.documentId must be a non-empty id.");
  }
  return withSelf(state, { location: clean, lastActivityAt: now }, now);
}

/** Record what the local user is doing; typing/editing counts as activity. */
export function setSelfActivity(
  state: PresenceState,
  activity: PresenceActivity,
  now: number,
): PresenceState {
  requireNow(now);
  const active = activity === "typing" || activity === "editing";
  return withSelf(
    state,
    {
      activity,
      status: activity === "idle" ? selfPeer(state).status : "active",
      lastActivityAt: active ? now : selfPeer(state).lastActivityAt,
    },
    now,
  );
}

export function setSelfStatus(
  state: PresenceState,
  status: PresenceStatus,
  now: number,
): PresenceState {
  requireNow(now);
  return withSelf(state, { status }, now);
}

export function setSelfProfile(
  state: PresenceState,
  profile: { displayName?: string; color?: string },
  now: number,
): PresenceState {
  requireNow(now);
  const self = selfPeer(state);
  return withSelf(
    state,
    {
      displayName:
        profile.displayName === undefined
          ? self.displayName
          : sanitizeDisplayName(profile.displayName),
      color: profile.color === undefined ? self.color : sanitizeColor(profile.color, self.peerId),
    },
    now,
  );
}

/**
 * The update a transport may send for the local user — or null while
 * offline/connecting. Presence is never queued: when a transport
 * connects it asks again and gets the then-current state, so nobody
 * ever receives a replayed "typing" from an hour ago.
 */
export function outboundUpdate(state: PresenceState, now: number): PresenceUpdate | null {
  requireNow(now);
  if (state.transport !== "connected") return null;
  const self = selfPeer(state);
  const update: PresenceUpdate = {
    peerId: self.peerId,
    sessionId: self.sessionId,
    seq: self.seq,
    displayName: self.displayName,
    color: self.color,
    status: self.status,
    activity: effectiveActivity(self, now),
    updatedAt: now,
  };
  if (self.location !== undefined) update.location = self.location;
  return update;
}

/** True only when a transport is actually connected. */
export function canSharePresence(state: PresenceState): boolean {
  return state.transport === "connected";
}

/**
 * Record what the transport reports. Dropping to offline does not
 * delete remembered peers (their last-seen info stays useful), but
 * every derived view immediately stops calling them live.
 */
export function setTransport(state: PresenceState, transport: TransportState): PresenceState {
  if (state.transport === transport) return state;
  return { ...state, transport };
}

// ---------------------------------------------------------------------------
// Remote updates: apply / leave / prune
// ---------------------------------------------------------------------------

export type ApplyResult =
  | { state: PresenceState; applied: true }
  | {
      state: PresenceState;
      applied: false;
      reason: "self" | "out-of-order" | "departed" | "room-full";
    };

/**
 * Apply one validated remote update, received at local time `now`.
 *
 * Ordering is per session: within a session only a higher seq
 * applies; a new sessionId (peer restarted) resets the sequence.
 * A tombstoned session can never apply again. An update claiming
 * the local user's peerId is always dropped — remote input cannot
 * impersonate self, whatever session it claims.
 *
 * Applying while offline is allowed (e.g. an imported snapshot):
 * the peer is remembered as last-seen, and freshness derivation
 * keeps them "unknown", never live, until a transport connects
 * and fresh heartbeats arrive.
 */
export function applyRemoteUpdate(
  state: PresenceState,
  update: PresenceUpdate,
  now: number,
): ApplyResult {
  requireNow(now);
  if (update.peerId === state.selfId) return { state, applied: false, reason: "self" };

  const departed = state.tombstones.some(
    (t) => t.peerId === update.peerId && t.sessionId === update.sessionId,
  );
  if (departed) return { state, applied: false, reason: "departed" };

  const existing = state.peers[update.peerId];
  if (
    existing !== undefined &&
    existing.sessionId === update.sessionId &&
    update.seq <= existing.seq
  ) {
    return { state, applied: false, reason: "out-of-order" };
  }

  let peers = state.peers;
  if (existing === undefined && Object.keys(peers).length >= MAX_PEERS) {
    // Make room from peers already presumed gone; if everyone is
    // genuinely present, the newcomer waits rather than evicting
    // a live writer.
    const pruned = pruneExpired(state, now);
    peers = pruned.peers;
    if (Object.keys(peers).length >= MAX_PEERS) {
      return { state: pruned, applied: false, reason: "room-full" };
    }
    state = pruned;
  }

  const activityChanged = existing === undefined || existing.activity !== update.activity;
  const peer: PresencePeer = {
    peerId: update.peerId,
    sessionId: update.sessionId,
    displayName: sanitizeDisplayName(update.displayName),
    color: sanitizeColor(update.color, update.peerId),
    isSelf: false,
    status: update.status,
    activity: update.activity,
    updatedAt: update.updatedAt,
    lastSeenAt: now,
    lastActivityAt: activityChanged ? now : (existing?.lastActivityAt ?? now),
    seq: update.seq,
  };
  if (update.location !== undefined) peer.location = update.location;
  return {
    state: { ...state, peers: { ...peers, [update.peerId]: peer } },
    applied: true,
  };
}

/**
 * A peer left (explicit goodbye from the transport). Removes them
 * and tombstones the session so a delayed heartbeat from that same
 * session cannot resurrect them; a genuine return is a new session.
 * Leaving self is a no-op — the local user is here by definition.
 */
export function applyPeerLeft(
  state: PresenceState,
  peerId: string,
  sessionId: string,
  now: number,
): PresenceState {
  requireNow(now);
  if (peerId === state.selfId) return state;
  const existing = state.peers[peerId];
  // A goodbye for an older session must not remove a newer one.
  if (existing !== undefined && existing.sessionId !== sessionId) return state;
  const peers = { ...state.peers };
  delete peers[peerId];
  const tombstone: PresenceTombstone = {
    peerId,
    sessionId,
    seq: existing?.seq ?? 0,
    leftAt: now,
  };
  const tombstones = [
    ...state.tombstones.filter(
      (t) => !(t.peerId === peerId && t.sessionId === sessionId),
    ),
    tombstone,
  ].slice(-MAX_TOMBSTONES);
  return { ...state, peers, tombstones };
}

/**
 * Drop remote peers presumed gone. Only meaningful while connected:
 * offline, silence proves nothing (we are the ones not listening),
 * so remembered peers are kept as last-seen instead of deleted on
 * a guess. Self is never pruned. Tombstones older than the expiry
 * window are forgotten — by then a delayed packet is implausible
 * and the cap keeps the list bounded regardless.
 */
export function pruneExpired(state: PresenceState, now: number): PresenceState {
  requireNow(now);
  const tombstones = state.tombstones.filter((t) => now - t.leftAt <= EXPIRE_AFTER_MS);
  if (state.transport !== "connected") {
    return tombstones.length === state.tombstones.length
      ? state
      : { ...state, tombstones };
  }
  let changed = tombstones.length !== state.tombstones.length;
  const peers: Record<string, PresencePeer> = {};
  for (const peer of Object.values(state.peers)) {
    if (!peer.isSelf && now - peer.lastSeenAt > EXPIRE_AFTER_MS) {
      changed = true;
      continue;
    }
    peers[peer.peerId] = peer;
  }
  return changed ? { ...state, peers, tombstones } : state;
}

// ---------------------------------------------------------------------------
// Derivation: freshness, effective status/activity, view models
// ---------------------------------------------------------------------------

export function freshnessOf(
  state: PresenceState,
  peer: PresencePeer,
  now: number,
): PresenceFreshness {
  if (peer.isSelf) return "self";
  if (state.transport !== "connected") return "unknown";
  const age = now - peer.lastSeenAt;
  if (age <= STALE_AFTER_MS) return "live";
  if (age <= EXPIRE_AFTER_MS) return "stale";
  return "expired";
}

/** Typing decays to editing; other activities stand until changed. */
export function effectiveActivity(peer: PresencePeer, now: number): PresenceActivity {
  if (peer.activity === "typing" && now - peer.lastActivityAt > TYPING_TTL_MS) {
    return "editing";
  }
  return peer.activity;
}

/**
 * Declared status, aged by inactivity: active -> idle -> away.
 * A declared "offline"/"away" is respected as-is; derivation only
 * ever moves a peer toward less present, never more.
 */
export function effectiveStatus(peer: PresencePeer, now: number): PresenceStatus {
  if (peer.status === "offline" || peer.status === "away") return peer.status;
  const inactiveFor = now - peer.lastActivityAt;
  if (inactiveFor > AWAY_AFTER_MS) return "away";
  if (peer.status === "idle" || inactiveFor > IDLE_AFTER_MS) return "idle";
  return "active";
}

export interface PresencePeerView {
  peer: PresencePeer;
  initials: string;
  freshness: PresenceFreshness;
  /** The only "online" claim the UI may make. */
  isLive: boolean;
  effectiveStatus: PresenceStatus;
  effectiveActivity: PresenceActivity;
  /** Ms since last heartbeat by our clock; 0 for self. */
  lastSeenMsAgo: number;
  /** One honest line, e.g. "Maya — editing Chorus" / "Maya — last seen 2m ago". */
  label: string;
}

function activityPhrase(activity: PresenceActivity): string {
  switch (activity) {
    case "typing":
      return "typing";
    case "editing":
      return "editing";
    case "reading":
      return "reading";
    case "idle":
      return "idle";
  }
}

/** Compact age: "just now", "40s ago", "2m ago", "3h ago", "2d ago". */
export function formatLastSeen(msAgo: number): string {
  const seconds = Math.floor(Math.max(0, msAgo) / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function peerView(
  state: PresenceState,
  peer: PresencePeer,
  now: number,
  sectionLabel?: (sectionId: string) => string | undefined,
): PresencePeerView {
  requireNow(now);
  const freshness = freshnessOf(state, peer, now);
  const status = effectiveStatus(peer, now);
  const activity = effectiveActivity(peer, now);
  const isLive = freshness === "live" && status !== "offline";
  const lastSeenMsAgo = peer.isSelf ? 0 : Math.max(0, now - peer.lastSeenAt);

  let label: string;
  if (peer.isSelf) {
    label = state.transport === "connected" ? "You — here now" : "You — on this device";
  } else if (isLive) {
    const where =
      peer.location?.sectionId !== undefined
        ? (sectionLabel?.(peer.location.sectionId) ?? peer.location.sectionId)
        : undefined;
    const doing =
      status === "away"
        ? "away"
        : status === "idle"
          ? "idle"
          : activityPhrase(activity);
    label = where !== undefined && status === "active"
      ? `${peer.displayName} — ${doing} ${where}`
      : `${peer.displayName} — ${doing}`;
  } else if (freshness === "stale") {
    label = `${peer.displayName} — connection quiet, last seen ${formatLastSeen(lastSeenMsAgo)}`;
  } else if (freshness === "expired") {
    label = `${peer.displayName} — last seen ${formatLastSeen(lastSeenMsAgo)}`;
  } else {
    // Offline/connecting: remembered, not present. Say exactly that.
    label = `${peer.displayName} — last seen ${formatLastSeen(lastSeenMsAgo)}, status unknown while offline`;
  }

  return {
    peer,
    initials: initialsFor(peer.displayName),
    freshness,
    isLive,
    effectiveStatus: status,
    effectiveActivity: activity,
    lastSeenMsAgo,
    label,
  };
}

const FRESHNESS_RANK: Record<PresenceFreshness, number> = {
  self: 0,
  live: 1,
  stale: 2,
  unknown: 3,
  expired: 4,
};

/**
 * Everyone the UI should show: self first, then live, stale,
 * unknown, expired; alphabetical within a tier for stable layout.
 * Expired peers are included (greyed, last-seen) until pruned —
 * hiding them silently would also be a claim.
 */
export function visiblePeers(
  state: PresenceState,
  now: number,
  sectionLabel?: (sectionId: string) => string | undefined,
): PresencePeerView[] {
  return Object.values(state.peers)
    .map((peer) => peerView(state, peer, now, sectionLabel))
    .sort((a, b) => {
      const rank = FRESHNESS_RANK[a.freshness] - FRESHNESS_RANK[b.freshness];
      if (rank !== 0) return rank;
      return a.peer.displayName.localeCompare(b.peer.displayName);
    });
}

/** Live remote peers (never includes self, stale, or offline-remembered). */
export function livePeers(state: PresenceState, now: number): PresencePeerView[] {
  return visiblePeers(state, now).filter((view) => view.isLive);
}

/** Live peers whose caret is in the given document (self excluded). */
export function peersInDocument(
  state: PresenceState,
  documentId: string,
  now: number,
): PresencePeerView[] {
  return livePeers(state, now).filter(
    (view) => view.peer.location?.documentId === documentId,
  );
}

/** Live peers in one section — the "someone else is in this chorus" hint. */
export function peersInSection(
  state: PresenceState,
  documentId: string,
  sectionId: string,
  now: number,
): PresencePeerView[] {
  return peersInDocument(state, documentId, now).filter(
    (view) => view.peer.location?.sectionId === sectionId,
  );
}

/** Live peers actively typing right now (typing TTL applied). */
export function typingPeers(state: PresenceState, now: number): PresencePeerView[] {
  return livePeers(state, now).filter((view) => view.effectiveActivity === "typing");
}

/** Normalized [start, end) range of a selection, direction removed. */
export function selectionRange(
  selection: PresenceSelection,
): { start: number; end: number } {
  return {
    start: Math.min(selection.anchor, selection.head),
    end: Math.max(selection.anchor, selection.head),
  };
}

/**
 * Do two selections touch? Carets (empty ranges) overlap only at the
 * exact same offset; a caret inside/at the edge of a range counts.
 * Used for a gentle "you're editing the same lines" hint, never a lock.
 */
export function selectionsOverlap(a: PresenceSelection, b: PresenceSelection): boolean {
  const ra = selectionRange(a);
  const rb = selectionRange(b);
  if (ra.start === ra.end && rb.start === rb.end) return ra.start === rb.start;
  return ra.start <= rb.end && rb.start <= ra.end;
}

/** Live peers whose selection overlaps the local user's, same document. */
export function peersOverlappingSelf(state: PresenceState, now: number): PresencePeerView[] {
  const self = selfPeer(state);
  const selfLocation = self.location;
  if (selfLocation?.selection === undefined) return [];
  const selfSelection = selfLocation.selection;
  return peersInDocument(state, selfLocation.documentId, now).filter((view) => {
    const selection = view.peer.location?.selection;
    return selection !== undefined && selectionsOverlap(selfSelection, selection);
  });
}

// ---------------------------------------------------------------------------
// Honest summary line
// ---------------------------------------------------------------------------

/**
 * The one line a presence bar may show. Offline wording never
 * implies anyone else is here; remembered peers are named as
 * last-seen with unknown status. Connected wording counts only
 * peers that are actually live right now.
 */
export function presenceSummary(state: PresenceState, now: number): string {
  requireNow(now);
  const remotes = Object.values(state.peers).filter((peer) => !peer.isSelf);

  if (state.transport !== "connected") {
    if (remotes.length === 0) {
      return "Offline — you're writing on this device only.";
    }
    const noun = remotes.length === 1 ? "writer" : "writers";
    return (
      `Offline — ${remotes.length} ${noun} last seen earlier; ` +
      "their current status is unknown."
    );
  }

  const live = livePeers(state, now);
  if (live.length === 0) return "Connected — just you here right now.";
  const typing = live.filter((view) => view.effectiveActivity === "typing");
  const names = live.map((view) => view.peer.displayName);
  const who =
    names.length <= 2
      ? names.join(" and ")
      : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  const base = `${who} ${live.length === 1 ? "is" : "are"} here now`;
  if (typing.length === 0) return `${base}.`;
  const typingNames = typing.map((view) => view.peer.displayName).join(", ");
  return `${base} — ${typingNames} typing.`;
}
