// Factory fallback for platforms with neither dart:io nor web storage —
// hands back an in-memory store so the editor still runs (session-only).

import '../memory_store.dart';
import '../store.dart';

/// a process-lifetime [NoteStore] (nothing persists)
Future<NoteStore> createPlatformNoteStore() async => MemoryNoteStore();
