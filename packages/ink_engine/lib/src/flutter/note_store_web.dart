// web factory — one Sembast database over IndexedDB (name must end .db,
// sembast_web's rule).

import 'package:sembast_web/sembast_web.dart';

import '../store.dart';
import 'note_store_sembast.dart';

/// a [NoteStore] persisted to IndexedDB as `pdfeditor-notes.db`
Future<NoteStore> createPlatformNoteStore() async =>
    SembastNoteStore.open(databaseFactoryWeb, 'pdfeditor-notes.db');
