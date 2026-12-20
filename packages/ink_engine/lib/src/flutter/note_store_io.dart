// io factory — one Sembast file in the app documents directory
// (iOS/Android/macOS/Windows/Linux).

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sembast/sembast_io.dart';

import '../store.dart';
import 'note_store_sembast.dart';

/// a [NoteStore] persisted to `<documents>/pdfeditor-notes.db`
Future<NoteStore> createPlatformNoteStore() async {
  final dir = await getApplicationDocumentsDirectory();
  return SembastNoteStore.open(
    databaseFactoryIo,
    p.join(dir.path, 'pdfeditor-notes.db'),
  );
}
