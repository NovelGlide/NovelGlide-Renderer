import 'package:json_annotation/json_annotation.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi_parser.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_cfi_parse_exception.dart';

/// Converts an [EpubCfi] to and from the CFI string on the bridge.
///
/// Serialises as the plain [EpubCfi.cfiString]. Deserialises by parsing the
/// string and throws [ReaderCfiParseException] when it is not a CFI: unlike a
/// stored value, a bridge message always carries a CFI the renderer just built.
class ReaderEpubCfiConverter extends JsonConverter<EpubCfi, String> {
  const ReaderEpubCfiConverter();

  @override
  EpubCfi fromJson(String json) {
    final EpubCfi? cfi = EpubCfiParser.parse(json);
    if (cfi == null) {
      throw const ReaderCfiParseException();
    }
    return cfi;
  }

  @override
  String toJson(EpubCfi object) => object.cfiString;
}
