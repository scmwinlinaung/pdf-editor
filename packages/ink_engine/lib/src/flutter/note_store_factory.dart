// The ONLY conditionally-imported file: pick the right Sembast factory per
// platform (io → documents-dir file, web → IndexedDB, neither → memory).

library;

/// create the platform's default NoteStore
export 'note_store_stub.dart'
    if (dart.library.js_interop) 'note_store_web.dart'
    if (dart.library.io) 'note_store_io.dart' show createPlatformNoteStore;
