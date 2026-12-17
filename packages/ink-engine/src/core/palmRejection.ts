// Auto palm rejection decision — session-global on purpose. The pen state
// must survive engine recreation (page switches within a note are fine since
// the engine persists, but opening ANOTHER note remounts the engine and a
// fresh instance must not let a resting palm draw before the pencil touches
// the new page). Web and Dart hosts share the same rule: a touch counts as a
// palm while a pencil has been seen recently — pencil strokes are always
// accompanied by palm contact, and pen activity (contact OR hover near the
// glass) refreshes the window continuously while the pen is in hand.

export const PALM_REJECT_WINDOW_MS = 2500;

let penSeen = false;
let lastPenAt = -Infinity;

/** Record pencil activity — any pointer event with pointerType 'pen':
 * contact (pointerdown) or hover (pointermove while the pen is near the
 * glass). Call with the host's monotonic clock (performance.now() on web). */
export function notePenActivity(now: number): void {
  penSeen = true;
  lastPenAt = now;
}

/** Forget the pencil — e.g. a test or a host that wants finger drawing back
 * without waiting out the window. */
export function resetPenActivity(): void {
  penSeen = false;
  lastPenAt = -Infinity;
}

/** Should this touch be rejected as a palm? True when a pencil has been seen
 * this session AND was active within the window. A finger-only session
 * (never saw a pen) draws normally; after the pen rests, finger drawing
 * recovers once the window lapses. */
export function palmRejectsTouch(now: number, windowMs: number = PALM_REJECT_WINDOW_MS): boolean {
  return penSeen && now - lastPenAt < windowMs;
}

/** has a pencil been seen at all this session? "Pencil only" mode builds on
 * this: once true, touch never draws — for devices where the pencil's
 * in-hand state is invisible (no hover events) a window heuristic can't
 * tell a resting palm from a deliberate finger, so pencil-first users opt
 * into a hard rule instead. */
export function penSeenThisSession(): boolean {
  return penSeen;
}
