/// DOM-free ink engine core for note apps — the pure Dart port of the
/// `@winlinaung/ink-engine` core. Ink capture math, note document model,
/// and the persistence interface. Runs anywhere Dart runs; hosts provide
/// their own canvas/gesture rendering (Flutter: CustomPainter + listeners).
///
/// Geometry convention throughout: positions are page fractions (0..1,
/// top-left origin); distances compare in a virtual 1000px-wide page space
/// aspect-corrected by the page height/width ratio.
library;

export 'src/commit.dart';
export 'src/erase.dart';
export 'src/underlay_doc.dart';
export 'src/import_pdf.dart';
export 'src/export_pdf.dart';
export 'src/hit_test.dart';
export 'src/image.dart';
export 'src/json_codec.dart';
export 'src/memory_store.dart';
export 'src/model.dart';
export 'src/palm_rejection.dart';
export 'src/predict.dart';
export 'src/ruler.dart';
export 'src/shapes.dart';
export 'src/smoothing.dart';
export 'src/store.dart';
export 'src/theme.dart';
export 'src/types.dart';
export 'src/width.dart';
