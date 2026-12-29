// Wave 10 lane 4 — collaboration presence model: local-first,
// no network, honest offline. The guarantees under test are mostly
// negative ones: offline never reads as online, stale presence is
// never queued or resurrected, and remote input can never
// impersonate self or inject unvalidated fields. Pure logic,
// explicit clock fixtures.
import { describe, expect, it } from "vitest";
import { CreativeError } from "../src/creative/core";
import {
  AWAY_AFTER_MS,
  EXPIRE_AFTER_MS,
  IDLE_AFTER_MS,
  MAX_PEERS,
  PRESENCE_PALETTE,
  STALE_AFTER_MS,
  TYPING_TTL_MS,
  applyPeerLeft,
  applyRemoteUpdate,
  canSharePresence,
  colorForPeer,
  createPresenceState,
  effectiveActivity,
  effectiveStatus,
  formatLastSeen,
  freshnessOf,
  initialsFor,
  livePeers,
  outboundUpdate,
  parsePresenceUpdate,
  peerView,
  peersInDocument,
  peersInSection,
  peersOverlappingSelf,
  presenceSummary,
  pruneExpired,
  sanitizeDisplayName,
  selectionRange,
  selectionsOverlap,
  selfPeer,
  setSelfActivity,
  setSelfLocation,
  setSelfProfile,
  setSelfStatus,
  setTransport,
  typingPeers,
  visiblePeers,
  type PresenceState,
  type PresenceUpdate,
} from "../src/creative/presence";

const T0 = 1_800_000_000_000;

const freshState = () =>
  createPresenceState(
    { peerId: "me", sessionId: "me-session-1", displayName: "Koda" },
    T0,
  );

const mayaUpdate = (patch: Partial<PresenceUpdate> = {}): PresenceUpdate => ({
  peerId: "maya",
  sessionId: "maya-session-1",
  seq: 1,
  displayName: "Maya Chen",
  color: colorForPeer("maya"),
  status: "active",
  activity: "editing",
  location: { documentId: "doc-1", sectionId: "chorus", selection: { anchor: 10, head: 10 } },
  updatedAt: T0,
  ...patch,
});

/** Connected state with Maya live at T0. */
const connectedWithMaya = (patch: Partial<PresenceUpdate> = {}): PresenceState => {
  const state = setTransport(freshState(), "connected");
  const result = applyRemoteUpdate(state, mayaUpdate(patch), T0);
  expect(result.applied).toBe(true);
  return result.state;
};

describe("createPresenceState — truthful starting point", () => {
  it("starts offline with only self; nobody else is claimed present", () => {
    const state = freshState();
    expect(state.transport).toBe("offline");
    expect(Object.keys(state.peers)).toEqual(["me"]);
    expect(selfPeer(state)).toMatchObject({
      displayName: "Koda",
      isSelf: true,
      status: "active",
    });
    expect(canSharePresence(state)).toBe(false);
    expect(presenceSummary(state, T0)).toBe(
      "Offline — you're writing on this device only.",
    );
  });

  it("rejects empty self ids and non-finite clocks", () => {
    expect(() =>
      createPresenceState({ peerId: " ", sessionId: "s", displayName: "Koda" }, T0),
    ).toThrow(CreativeError);
    expect(() =>
      createPresenceState({ peerId: "me", sessionId: "s", displayName: "Koda" }, NaN),
    ).toThrow(CreativeError);
  });

  it("assigns stable palette colors and cleans the display name", () => {
    const state = createPresenceState(
      { peerId: "me", sessionId: "s", displayName: "  Koda   Lynn  " },
      T0,
    );
    expect(selfPeer(state).displayName).toBe("Koda Lynn");
    expect(PRESENCE_PALETTE).toContain(selfPeer(state).color);
    expect(colorForPeer("maya")).toBe(colorForPeer("maya"));
    expect(PRESENCE_PALETTE).toContain(colorForPeer("anyone-at-all"));
  });
});

describe("identity helpers", () => {
  it("initials: two names, one name, empty", () => {
    expect(initialsFor("Maya Chen")).toBe("MC");
    expect(initialsFor("koda")).toBe("K");
    expect(initialsFor("  ")).toBe("?");
    expect(initialsFor("Ana Maria Ruiz")).toBe("AR");
  });

  it("sanitizeDisplayName strips controls, collapses space, caps, falls back", () => {
    expect(sanitizeDisplayName("Maya\u0007\u200b Chen")).toBe("Maya Chen");
    expect(sanitizeDisplayName("x".repeat(80))).toHaveLength(40);
    expect(sanitizeDisplayName("")).toBe("Writer");
    expect(sanitizeDisplayName(42)).toBe("Writer");
    expect(sanitizeDisplayName(undefined)).toBe("Writer");
  });
});

describe("self updates", () => {
  it("location/activity/status/profile bump seq and stay self", () => {
    let state = freshState();
    state = setSelfLocation(
      state,
      { documentId: "doc-1", sectionId: "verse", selection: { anchor: 5, head: 9 } },
      T0 + 1_000,
    );
    state = setSelfActivity(state, "typing", T0 + 2_000);
    state = setSelfProfile(state, { displayName: "colda koda" }, T0 + 3_000);
    const self = selfPeer(state);
    expect(self.location).toEqual({
      documentId: "doc-1",
      sectionId: "verse",
      selection: { anchor: 5, head: 9 },
    });
    expect(self.activity).toBe("typing");
    expect(self.displayName).toBe("colda koda");
    expect(self.seq).toBe(3);
    expect(self.isSelf).toBe(true);
    expect(self.lastActivityAt).toBe(T0 + 2_000);
  });

  it("clamps wild selection offsets and rejects a bad document id", () => {
    const state = setSelfLocation(
      freshState(),
      { documentId: "doc-1", selection: { anchor: -50, head: 99_000_000 } },
      T0,
    );
    expect(selfPeer(state).location?.selection).toEqual({ anchor: 0, head: 2_000_000 });
    expect(() => setSelfLocation(freshState(), { documentId: " " }, T0)).toThrow(
      CreativeError,
    );
    expect(selfPeer(setSelfLocation(state, undefined, T0)).location).toBeUndefined();
  });

  it("an invalid chosen color falls back to the palette color", () => {
    const state = setSelfProfile(freshState(), { color: "red; background:url(x)" }, T0);
    expect(selfPeer(state).color).toBe(colorForPeer("me"));
    const chosen = setSelfProfile(freshState(), { color: "#A1B2C3" }, T0);
    expect(selfPeer(chosen).color).toBe("#a1b2c3");
  });
});

describe("honest offline — no outbox, no live claims", () => {
  it("outboundUpdate is null offline and connecting, real when connected", () => {
    let state = setSelfLocation(freshState(), { documentId: "doc-1" }, T0);
    expect(outboundUpdate(state, T0)).toBeNull();
    state = setTransport(state, "connecting");
    expect(outboundUpdate(state, T0)).toBeNull();
    expect(canSharePresence(state)).toBe(false);
    state = setTransport(state, "connected");
    expect(canSharePresence(state)).toBe(true);
    expect(outboundUpdate(state, T0 + 500)).toMatchObject({
      peerId: "me",
      sessionId: "me-session-1",
      displayName: "Koda",
      updatedAt: T0 + 500,
      location: { documentId: "doc-1" },
    });
  });

  it("a remembered peer is last-seen/unknown offline, never live or typing", () => {
    // Update applied while offline (e.g. imported snapshot).
    const result = applyRemoteUpdate(
      freshState(),
      mayaUpdate({ activity: "typing" }),
      T0,
    );
    expect(result.applied).toBe(true);
    const state = result.state;
    const view = peerView(state, state.peers.maya, T0 + 1_000);
    expect(view.freshness).toBe("unknown");
    expect(view.isLive).toBe(false);
    expect(view.label).toContain("status unknown while offline");
    expect(livePeers(state, T0 + 1_000)).toEqual([]);
    expect(typingPeers(state, T0 + 1_000)).toEqual([]);
    expect(presenceSummary(state, T0 + 1_000)).toBe(
      "Offline — 1 writer last seen earlier; their current status is unknown.",
    );
  });

  it("dropping the transport immediately un-lives everyone", () => {
    const connected = connectedWithMaya({ activity: "typing" });
    expect(livePeers(connected, T0)).toHaveLength(1);
    const dropped = setTransport(connected, "offline");
    expect(livePeers(dropped, T0)).toEqual([]);
    expect(typingPeers(dropped, T0)).toEqual([]);
    // Remembered, not deleted — but labelled honestly.
    expect(dropped.peers.maya).toBeDefined();
    expect(presenceSummary(dropped, T0)).toContain("Offline");
  });

  it("pruneExpired offline deletes nobody on a guess", () => {
    const state = applyRemoteUpdate(freshState(), mayaUpdate(), T0).state;
    const later = pruneExpired(state, T0 + EXPIRE_AFTER_MS * 10);
    expect(later.peers.maya).toBeDefined();
    expect(peerView(later, later.peers.maya, T0 + EXPIRE_AFTER_MS * 10).isLive).toBe(false);
  });
});

describe("freshness derivation while connected", () => {
  it("live -> stale -> expired by heartbeat age, boundaries inclusive", () => {
    const state = connectedWithMaya();
    const maya = state.peers.maya;
    expect(freshnessOf(state, maya, T0 + STALE_AFTER_MS)).toBe("live");
    expect(freshnessOf(state, maya, T0 + STALE_AFTER_MS + 1)).toBe("stale");
    expect(freshnessOf(state, maya, T0 + EXPIRE_AFTER_MS)).toBe("stale");
    expect(freshnessOf(state, maya, T0 + EXPIRE_AFTER_MS + 1)).toBe("expired");
    expect(freshnessOf(state, selfPeer(state), T0 + EXPIRE_AFTER_MS * 100)).toBe("self");
  });

  it("stale and expired peers are not live, typing, or in-section", () => {
    const state = connectedWithMaya({ activity: "typing" });
    const staleAt = T0 + STALE_AFTER_MS + 1;
    expect(livePeers(state, staleAt)).toEqual([]);
    expect(peersInSection(state, "doc-1", "chorus", staleAt)).toEqual([]);
    const view = peerView(state, state.peers.maya, staleAt);
    expect(view.label).toContain("connection quiet");
    expect(presenceSummary(state, staleAt)).toBe("Connected — just you here right now.");
  });

  it("a peer who declares offline is not live even with a fresh heartbeat", () => {
    const state = connectedWithMaya({ status: "offline" });
    const view = peerView(state, state.peers.maya, T0);
    expect(view.freshness).toBe("live");
    expect(view.isLive).toBe(false);
    expect(livePeers(state, T0)).toEqual([]);
  });

  it("freshness uses receive time, not the sender's clock", () => {
    // Maya's clock claims next year; we received it at T0.
    const state = connectedWithMaya({ updatedAt: T0 + 365 * 86_400_000 });
    expect(freshnessOf(state, state.peers.maya, T0 + STALE_AFTER_MS + 1)).toBe("stale");
  });

  it("pruneExpired connected removes the gone, keeps self and the live", () => {
    let state = connectedWithMaya();
    const bo = applyRemoteUpdate(
      state,
      mayaUpdate({ peerId: "bo", sessionId: "bo-1", displayName: "Bo" }),
      T0 + EXPIRE_AFTER_MS,
    );
    state = bo.state;
    const pruned = pruneExpired(state, T0 + EXPIRE_AFTER_MS + 1);
    expect(pruned.peers.maya).toBeUndefined();
    expect(pruned.peers.bo).toBeDefined();
    expect(pruned.peers.me).toBeDefined();
  });
});

describe("applyRemoteUpdate — ordering and impersonation", () => {
  it("drops out-of-order and duplicate seq within a session", () => {
    let state = connectedWithMaya({ seq: 5 });
    const older = applyRemoteUpdate(state, mayaUpdate({ seq: 5, activity: "typing" }), T0 + 1);
    expect(older).toMatchObject({ applied: false, reason: "out-of-order" });
    const newer = applyRemoteUpdate(state, mayaUpdate({ seq: 6, activity: "typing" }), T0 + 2);
    expect(newer.applied).toBe(true);
    state = newer.state;
    expect(state.peers.maya.activity).toBe("typing");
    expect(state.peers.maya.lastSeenAt).toBe(T0 + 2);
  });

  it("a new session resets the sequence (peer restarted)", () => {
    const state = connectedWithMaya({ seq: 99 });
    const restarted = applyRemoteUpdate(
      state,
      mayaUpdate({ sessionId: "maya-session-2", seq: 0 }),
      T0 + 1_000,
    );
    expect(restarted.applied).toBe(true);
    expect(restarted.state.peers.maya.sessionId).toBe("maya-session-2");
  });

  it("remote input can never impersonate self", () => {
    const state = setTransport(freshState(), "connected");
    const forged = applyRemoteUpdate(
      state,
      mayaUpdate({ peerId: "me", sessionId: "attacker", displayName: "Not Koda" }),
      T0,
    );
    expect(forged).toMatchObject({ applied: false, reason: "self" });
    expect(selfPeer(forged.state).displayName).toBe("Koda");
  });

  it("room cap: expired peers make room; a full live room refuses", () => {
    let state = setTransport(freshState(), "connected");
    for (let i = 0; i < MAX_PEERS - 1; i += 1) {
      const result = applyRemoteUpdate(
        state,
        mayaUpdate({ peerId: `peer-${i}`, sessionId: `s-${i}`, displayName: `P${i}` }),
        T0,
      );
      expect(result.applied).toBe(true);
      state = result.state;
    }
    expect(Object.keys(state.peers)).toHaveLength(MAX_PEERS);
    const refused = applyRemoteUpdate(
      state,
      mayaUpdate({ peerId: "late", sessionId: "s-late", displayName: "Late" }),
      T0 + 1_000,
    );
    expect(refused).toMatchObject({ applied: false, reason: "room-full" });
    // After everyone expires, the same newcomer gets in.
    const admitted = applyRemoteUpdate(
      state,
      mayaUpdate({ peerId: "late", sessionId: "s-late", displayName: "Late" }),
      T0 + EXPIRE_AFTER_MS + 1,
    );
    expect(admitted.applied).toBe(true);
    expect(admitted.state.peers.late).toBeDefined();
    expect(Object.keys(admitted.state.peers).length).toBeLessThanOrEqual(MAX_PEERS);
  });
});

describe("applyPeerLeft — tombstones", () => {
  it("a delayed heartbeat cannot resurrect a departed session", () => {
    let state = connectedWithMaya({ seq: 3 });
    state = applyPeerLeft(state, "maya", "maya-session-1", T0 + 1_000);
    expect(state.peers.maya).toBeUndefined();
    const zombie = applyRemoteUpdate(state, mayaUpdate({ seq: 4 }), T0 + 2_000);
    expect(zombie).toMatchObject({ applied: false, reason: "departed" });
    // A genuine return is a new session and applies fine.
    const back = applyRemoteUpdate(
      state,
      mayaUpdate({ sessionId: "maya-session-2", seq: 0 }),
      T0 + 3_000,
    );
    expect(back.applied).toBe(true);
  });

  it("a goodbye for an old session does not remove a newer one; self never leaves", () => {
    let state = connectedWithMaya();
    state = applyRemoteUpdate(
      state,
      mayaUpdate({ sessionId: "maya-session-2", seq: 0 }),
      T0 + 1_000,
    ).state;
    const after = applyPeerLeft(state, "maya", "maya-session-1", T0 + 2_000);
    expect(after.peers.maya.sessionId).toBe("maya-session-2");
    expect(applyPeerLeft(after, "me", "me-session-1", T0).peers.me).toBeDefined();
  });
});

describe("parsePresenceUpdate — untrusted wire input", () => {
  it("accepts a well-formed update and ignores extra fields", () => {
    const parsed = parsePresenceUpdate({
      ...mayaUpdate(),
      admin: true,
      location: { documentId: "doc-1", sectionId: "chorus", selection: { anchor: 3, head: 7 } },
    });
    expect(parsed).toMatchObject({
      peerId: "maya",
      seq: 1,
      location: { documentId: "doc-1", selection: { anchor: 3, head: 7 } },
    });
    expect(parsed).not.toHaveProperty("admin");
  });

  it("rejects malformed packets outright instead of partially applying", () => {
    const bad: unknown[] = [
      null,
      "maya",
      {},
      { ...mayaUpdate(), peerId: "" },
      { ...mayaUpdate(), peerId: "x".repeat(500) },
      { ...mayaUpdate(), sessionId: 7 },
      { ...mayaUpdate(), seq: -1 },
      { ...mayaUpdate(), seq: NaN },
      { ...mayaUpdate(), status: "online-ish" },
      { ...mayaUpdate(), activity: "vibing" },
    ];
    for (const packet of bad) expect(parsePresenceUpdate(packet)).toBeNull();
  });

  it("caps and cleans fields that are merely rude, not fatal", () => {
    const parsed = parsePresenceUpdate({
      ...mayaUpdate(),
      displayName: `  Maya\u0000 ${"x".repeat(100)}`,
      color: "javascript:alert(1)",
      location: {
        documentId: "doc-1",
        selection: { anchor: -10, head: Number.POSITIVE_INFINITY },
      },
      updatedAt: "yesterday",
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.displayName.length).toBeLessThanOrEqual(40);
    expect(parsed!.color).toBe(colorForPeer("maya"));
    // A non-finite offset kills the selection, not the whole update.
    expect(parsed!.location).toEqual({ documentId: "doc-1" });
    expect(parsed!.updatedAt).toBe(0);
  });
});

describe("effective status and activity aging", () => {
  it("typing decays to editing after the TTL", () => {
    const state = connectedWithMaya({ activity: "typing" });
    const maya = state.peers.maya;
    expect(effectiveActivity(maya, T0 + TYPING_TTL_MS)).toBe("typing");
    expect(effectiveActivity(maya, T0 + TYPING_TTL_MS + 1)).toBe("editing");
    expect(typingPeers(state, T0)).toHaveLength(1);
    expect(typingPeers(state, T0 + TYPING_TTL_MS + 1)).toEqual([]);
  });

  it("active ages to idle, then away; declared away/offline respected", () => {
    const state = connectedWithMaya();
    const maya = state.peers.maya;
    expect(effectiveStatus(maya, T0 + IDLE_AFTER_MS)).toBe("active");
    expect(effectiveStatus(maya, T0 + IDLE_AFTER_MS + 1)).toBe("idle");
    expect(effectiveStatus(maya, T0 + AWAY_AFTER_MS + 1)).toBe("away");
    const away = { ...maya, status: "away" as const };
    expect(effectiveStatus(away, T0)).toBe("away");
    const idle = { ...maya, status: "idle" as const, lastActivityAt: T0 };
    expect(effectiveStatus(idle, T0)).toBe("idle");
  });

  it("setSelfStatus offline is reflected in the outbound update", () => {
    let state = setTransport(freshState(), "connected");
    state = setSelfStatus(state, "offline", T0);
    expect(outboundUpdate(state, T0)?.status).toBe("offline");
  });
});

describe("views, labels, and summary", () => {
  it("visiblePeers: self first, then live, stale, unknown; stable order", () => {
    let state = connectedWithMaya();
    state = applyRemoteUpdate(
      state,
      mayaUpdate({ peerId: "bo", sessionId: "bo-1", displayName: "Bo" }),
      T0 - STALE_AFTER_MS - 1_000, // already stale at T0
    ).state;
    const views = visiblePeers(state, T0);
    expect(views.map((v) => v.peer.peerId)).toEqual(["me", "maya", "bo"]);
    expect(views[0].label).toBe("You — here now");
    expect(views[1].label).toBe("Maya Chen — editing chorus");
    expect(views[2].freshness).toBe("stale");
  });

  it("section labels resolve through the caller's lookup", () => {
    const state = connectedWithMaya();
    const view = peerView(state, state.peers.maya, T0, (id) =>
      id === "chorus" ? "the Chorus" : undefined,
    );
    expect(view.label).toBe("Maya Chen — editing the Chorus");
    expect(view.initials).toBe("MC");
  });

  it("summary names live writers and who is typing; counts only the live", () => {
    let state = connectedWithMaya({ activity: "typing" });
    expect(presenceSummary(state, T0)).toBe("Maya Chen is here now — Maya Chen typing.");
    state = applyRemoteUpdate(
      state,
      mayaUpdate({ peerId: "bo", sessionId: "bo-1", displayName: "Bo", activity: "reading" }),
      T0,
    ).state;
    expect(presenceSummary(state, T0 + TYPING_TTL_MS + 1)).toBe(
      "Bo and Maya Chen are here now.",
    );
  });

  it("formatLastSeen buckets ages and clamps clock skew", () => {
    expect(formatLastSeen(-5_000)).toBe("just now");
    expect(formatLastSeen(9_999)).toBe("just now");
    expect(formatLastSeen(40_000)).toBe("40s ago");
    expect(formatLastSeen(5 * 60_000)).toBe("5m ago");
    expect(formatLastSeen(3 * 3_600_000)).toBe("3h ago");
    expect(formatLastSeen(2 * 86_400_000)).toBe("2d ago");
  });
});

describe("location awareness queries", () => {
  it("peersInDocument / peersInSection only count live peers there", () => {
    let state = connectedWithMaya();
    state = applyRemoteUpdate(
      state,
      mayaUpdate({
        peerId: "bo",
        sessionId: "bo-1",
        displayName: "Bo",
        location: { documentId: "doc-2", sectionId: "chorus" },
      }),
      T0,
    ).state;
    expect(peersInDocument(state, "doc-1", T0).map((v) => v.peer.peerId)).toEqual(["maya"]);
    expect(peersInSection(state, "doc-1", "chorus", T0)).toHaveLength(1);
    expect(peersInSection(state, "doc-1", "verse", T0)).toEqual([]);
  });

  it("selectionsOverlap: carets, ranges, edges, direction", () => {
    const caret = (at: number) => ({ anchor: at, head: at });
    expect(selectionsOverlap(caret(5), caret(5))).toBe(true);
    expect(selectionsOverlap(caret(5), caret(6))).toBe(false);
    expect(selectionsOverlap({ anchor: 10, head: 0 }, caret(10))).toBe(true);
    expect(selectionsOverlap({ anchor: 0, head: 10 }, { anchor: 20, head: 30 })).toBe(false);
    expect(selectionRange({ anchor: 9, head: 2 })).toEqual({ start: 2, end: 9 });
  });

  it("peersOverlappingSelf finds live peers on the same lines only", () => {
    let state = connectedWithMaya(); // Maya caret at 10 in doc-1
    state = setSelfLocation(
      state,
      { documentId: "doc-1", selection: { anchor: 8, head: 12 } },
      T0,
    );
    expect(peersOverlappingSelf(state, T0).map((v) => v.peer.peerId)).toEqual(["maya"]);
    const moved = setSelfLocation(
      state,
      { documentId: "doc-1", selection: { anchor: 100, head: 100 } },
      T0,
    );
    expect(peersOverlappingSelf(moved, T0)).toEqual([]);
    const noCaret = setSelfLocation(state, { documentId: "doc-1" }, T0);
    expect(peersOverlappingSelf(noCaret, T0)).toEqual([]);
  });
});

describe("immutability", () => {
  it("updates return new state and never mutate the input", () => {
    const before = connectedWithMaya();
    const snapshot = JSON.stringify(before);
    applyRemoteUpdate(before, mayaUpdate({ seq: 2, activity: "typing" }), T0 + 1);
    applyPeerLeft(before, "maya", "maya-session-1", T0 + 1);
    setSelfActivity(before, "typing", T0 + 1);
    pruneExpired(before, T0 + EXPIRE_AFTER_MS + 1);
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it("state and wire updates are JSON-serializable", () => {
    const state = connectedWithMaya();
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    const wire = outboundUpdate(state, T0);
    expect(parsePresenceUpdate(JSON.parse(JSON.stringify(wire)))).toEqual(wire);
  });
});
