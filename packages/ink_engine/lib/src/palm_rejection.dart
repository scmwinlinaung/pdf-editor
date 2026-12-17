/// Auto palm rejection decision — session-global on purpose. The pen state
/// must survive whatever host lifecycle swaps input surfaces (page switches,
/// new notes): a palm resting on the glass must stay rejected on the new
/// surface until the pencil actually touches it. Web and Dart hosts share
/// the same rule: a touch counts as a palm while a pencil has been seen
/// recently — pencil strokes are always accompanied by palm contact, and
/// pen activity (contact OR hover near the glass) refreshes the window
/// continuously while the pen is in hand.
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
