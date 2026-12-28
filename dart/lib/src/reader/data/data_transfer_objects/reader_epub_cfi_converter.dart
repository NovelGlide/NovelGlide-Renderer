import 'package:json_annotation/json_annotation.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/services/epub_cfi_parser.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_cfi_parse_exception.dart';

/// Converts an [EpubCfiEntity] to and from the CFI string on the bridge.
///
/// Serialises as the plain [EpubCfiEntity.cfiString]. Deserialises by parsing the
/// string and throws [ReaderCfiParseException] when it is not a CFI: unlike a
/// stored value, a bridge message always carries a CFI the renderer just built.
class ReaderEpubCfiConverter extends JsonConverter<EpubCfiEntity, String> {
  const ReaderEpubCfiConverter();

  @override
  EpubCfiEntity fromJson(String json) {
    final EpubCfiEntity? cfi = EpubCfiParser.parse(json);
    if (cfi == null) {
      throw const ReaderCfiParseException();
    }
    return cfi;
  }

  @override
  String toJson(EpubCfiEntity object) => object.cfiString;
}
