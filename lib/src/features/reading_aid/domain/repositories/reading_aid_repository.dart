import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_book_script_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';

/// Controls the readings shown over Chinese and Japanese text.
abstract class ReadingAidRepository {
  /// Toggle the CJK reading-aid overlay (furigana / pinyin), pick the
  /// resolved Chinese notation mode, and pick the per-book language
  /// override. Coupled values, so a method rather than scalar setters.
  /// [zhReadingMode] is already resolved by the cubit — never
  /// [ReadingAidZhReadingModeEnum.auto].
  void setReadingAid({
    required bool enabled,
    required ReadingAidZhReadingModeEnum zhReadingMode,
    required ReadingAidLanguageEnum language,
    required bool toneSandhi,
  });

  /// Emits the Chinese script the renderer detected after a Chinese
  /// section loads (`hant` / `hans` / `unknown`). Dart owns the gate
  /// decision: the cubit re-resolves the reading-aid mode + re-applies
  /// when this arrives. An initial `unknown` may precede the real
  /// script once detection completes.
  Stream<ReadingAidBookScriptEnum> get onSetBookScript;

  /// Emits when the renderer failed to render the reading-aid overlay for
  /// the current page (e.g. the tokenizer dictionary could not load).
  /// Carries no payload — reading continues; the UI shows a non-blocking
  /// error chip. The renderer never forwards any EPUB text on this route.
  Stream<void> get onReadingAidError;
}
