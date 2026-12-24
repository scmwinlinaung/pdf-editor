/// Flutter editor surface for ink_engine — widgets, the pointer controller,
/// renderers, the doc controller, and a cross-platform Sembast NoteStore.
/// The pure core remains at package:ink_engine/ink_engine.dart.
///
/// ```dart
/// final store = await createPlatformNoteStore();
/// final doc = NoteDocController(store: store);
/// await doc.load(null); // open most recent or create a new notebook
/// runApp(MaterialApp(home: NoteEditorView(doc: doc, onClose: () {})));
/// ```
library;

export 'src/flutter/canvas_stage.dart';
export 'src/flutter/engine.dart';
export 'src/flutter/image_cache.dart';
export 'src/flutter/image_overlay.dart';
export 'src/flutter/image_pipeline.dart';
export 'src/flutter/image_picker_adapter.dart';
export 'src/flutter/ink_renderer.dart';
export 'src/flutter/note_doc_controller.dart';
export 'src/flutter/note_editor_view.dart';
export 'src/flutter/note_store_factory.dart';
export 'src/flutter/note_store_sembast.dart';
export 'src/flutter/painters.dart';
export 'src/flutter/page_rail.dart';
export 'src/flutter/picture_cache.dart';
export 'src/flutter/ruler_overlay.dart';
export 'src/flutter/theme_data.dart';
export 'src/flutter/tool_dock.dart';
export 'src/flutter/underlay_cache.dart';
