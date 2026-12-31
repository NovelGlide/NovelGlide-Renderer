import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';

/// Bridge codes for [ReadingAidWordListEnum] on the `setWordList` route, which
/// are the page's codes for a script and the folder it asks for the files in.
///
/// The renderer drops a code it doesn't know, so a code changes only together
/// with the renderer. `test/fixtures/reader_bridge_codes/codes.json` in this
/// repository is the list both sides are tested against.
class ReadingAidWordListConverter
    implements JsonConverter<ReadingAidWordListEnum, String> {
  const ReadingAidWordListConverter();

  @override
  String toJson(ReadingAidWordListEnum object) => switch (object) {
    ReadingAidWordListEnum.traditionalChinese => 'hant',
    ReadingAidWordListEnum.simplifiedChinese => 'hans',
  };

  /// The renderer sends no word list; the member exists because [JsonConverter]
  /// requires it. A [json] no member owns throws [BridgeUnknownCodeException].
  @override
  ReadingAidWordListEnum fromJson(String json) {
    for (final ReadingAidWordListEnum value in ReadingAidWordListEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const BridgeUnknownCodeException();
  }
}
