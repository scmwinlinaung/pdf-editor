// Auto palm rejection decision — session-global on purpose. The pen state
// must survive engine recreation (page switches within a note are fine since
// the engine persists, but opening ANOTHER note remounts the engine and a
// fresh instance must not let a resting palm draw before the pencil touches
// the new page). Web and Dart hosts share the same rule: a touch counts as a
// palm while a pencil has been seen recently — pencil strokes are always
// accompanied by palm contact, and pen activity (contact OR hover near the
// glass) refreshes the window continuously while the pen is in hand.
//
// Pen-less tablets (Galaxy Tab A7 Lite + capacitive stylus, finger writers)
// never emit 'pen' events, so the window above is inert there — contact SIZE
// is the only palm signal a digitizer gives us. Android reports the touch
// ellipse (PointerEvent.width/height, CSS px): a stylus tip is ~15–30px, a
// finger ~55–90px, a palm ~175px and up on every screen we care about. The
// classifier below self-calibrates — it only rejects once this session has
// seen BOTH a small and a large contact — so a digitizer that reports one
// constant size for everything can never block all drawing.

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

// --- contact-size rejection (pen-less tablets) ------------------------------

/** A contact this wide (CSS px, major axis) is palm-sized. ~110px spans the
 * densities we care about: 16mm on a Tab A7 Lite (7px/mm), 21mm on an iPad
 * (5.2px/mm) — comfortably above a finger pad (~10mm) or a stylus tip. */
export const PALM_MIN_CONTACT_PX = 110;
/** contacts up to this are "small" for calibration (0.8 × the palm line) */
const SMALL_CONTACT_PX = 88;

let smallContactSeen = false;
let largeContactSeen = false;

/** Feed every touch contact's size (max of width/height, CSS px) at
 * pointerdown. Builds the calibration `palmSizedContact` needs. */
export function noteContactSize(contactPx: number): void {
  if (!(contactPx > 1)) return; // browser doesn't report contact size
  if (contactPx >= PALM_MIN_CONTACT_PX) largeContactSeen = true;
  else if (contactPx <= SMALL_CONTACT_PX) smallContactSeen = true;
}

/** Is this touch contact palm-sized? Only answers true once the session has
 * seen both a small (stylus/finger) and a large (palm) contact — digitizers
 * that report a constant size for everything never engage, so the worst case
 * stays "palm draws", never "nothing draws". */
export function palmSizedContact(contactPx: number): boolean {
  if (!(contactPx > 1)) return false;
  if (!(smallContactSeen && largeContactSeen)) return false;
  return contactPx >= PALM_MIN_CONTACT_PX;
}

/** Forget the calibration — tests only. */
export function resetContactSizeCalibration(): void {
  smallContactSeen = false;
  largeContactSeen = false;
}
