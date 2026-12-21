/// Auto palm rejection decision — session-global on purpose. The pen state
/// must survive whatever host lifecycle swaps input surfaces (page switches,
/// new notes): a palm resting on the glass must stay rejected on the new
/// surface until the pencil actually touches it. Web and Dart hosts share
/// the same rule: a touch counts as a palm while a pencil has been seen
/// recently — pencil strokes are always accompanied by palm contact, and
/// pen activity (contact OR hover near the glass) refreshes the window
/// continuously while the pen is in hand.
///
/// Pen-less tablets (Galaxy Tab A7 Lite + capacitive stylus, finger writers)
/// never emit stylus events, so the window above is inert there — contact
/// SIZE is the only palm signal a digitizer gives us. Android reports the
/// touch ellipse (radius fields, logical px): a stylus tip is ~15–30px, a
/// finger ~55–90px, a palm ~175px and up on every screen we care about. The
/// classifier below self-calibrates — it only rejects once this session has
/// seen BOTH a small and a large contact — so a digitizer that reports one
/// constant size for everything can never block all drawing.
library;

/// A touch is treated as a palm this long after the last pen activity.
const palmRejectWindowMs = 2500;

bool _penSeen = false;
int _lastPenAt = -1 << 63;

/// Record pencil activity — any pointer event with kind PointerDeviceKind
/// .stylus: contact (pointer down) or hover (pointer move while the pen is
/// near the glass). Call with the host's monotonic clock in milliseconds
/// (e.g. `dateTimeNowMilliseconds()` or an event timestamp).
void notePenActivity(int nowMs) {
  _penSeen = true;
  _lastPenAt = nowMs;
}

/// Forget the pencil — a host that wants finger drawing back without
/// waiting out the window.
void resetPenActivity() {
  _penSeen = false;
  _lastPenAt = -1 << 63;
}

/// Should this touch be rejected as a palm? True when a pencil has been
/// seen this session AND was active within the window. A finger-only
/// session (never saw a pen) draws normally; after the pen rests, finger
/// drawing recovers once the window lapses.
bool palmRejectsTouch(int nowMs, {int windowMs = palmRejectWindowMs}) {
  return _penSeen && nowMs - _lastPenAt < windowMs;
}

/// Has a pencil been seen at all this session? For "pencil only" hosts:
/// on devices whose pencil does not emit hover events a window heuristic
/// cannot tell a resting palm from a deliberate finger, so pencil-first
/// writers opt into rejecting every touch once this turns true.
bool penSeenThisSession() => _penSeen;

// --- contact-size rejection (pen-less tablets) ------------------------------

/// A contact this wide (logical px, major axis) is palm-sized. ~110px spans
/// the densities we care about: 16mm on a Tab A7 Lite (7px/mm), 21mm on an
/// iPad (5.2px/mm) — comfortably above a finger pad (~10mm) or a stylus tip.
const palmMinContactPx = 110.0;

/// Contacts up to this are "small" for calibration (0.8 × the palm line).
const _smallContactPx = 88.0;

bool _smallContactSeen = false;
bool _largeContactSeen = false;

/// Feed every touch contact's size (major axis, logical px) at pointer
/// down. Builds the calibration [palmSizedContact] needs.
void noteContactSize(double contactPx) {
  if (!(contactPx > 1)) return; // platform doesn't report contact size
  if (contactPx >= palmMinContactPx) {
    _largeContactSeen = true;
  } else if (contactPx <= _smallContactPx) {
    _smallContactSeen = true;
  }
}

/// Is this touch contact palm-sized? Only answers true once the session has
/// seen both a small (stylus/finger) and a large (palm) contact — digitizers
/// that report a constant size for everything never engage, so the worst
/// case stays "palm draws", never "nothing draws".
bool palmSizedContact(double contactPx) {
  if (!(contactPx > 1)) return false;
  if (!(_smallContactSeen && _largeContactSeen)) return false;
  return contactPx >= palmMinContactPx;
}

/// Forget the calibration — tests only.
void resetContactSizeCalibration() {
  _smallContactSeen = false;
  _largeContactSeen = false;
}
