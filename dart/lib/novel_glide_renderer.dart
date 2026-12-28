/// A Flutter plugin that hosts the NovelGlide renderer in a WebView and gives
/// Dart a typed interface to it.
///
/// Start at [ReaderBridgeFactory]: make one for the life of the app, call
/// [ReaderBridgeFactory.createBundle] for each book that opens, and put the
/// bundle's WebView controller in a `WebViewWidget`.
library;

export 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
export 'package:novel_glide_renderer/src/epub_cfi/domain/services/epub_cfi_parser.dart';
export 'package:novel_glide_renderer/src/highlight/domain/entities/highlight_style_enum.dart';
export 'package:novel_glide_renderer/src/reader/data/data_sources/reader_book_entry_data_source.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_book_script_enum.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_nearby_page_picture_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_element_range_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentences_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_rect_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_ruby_run_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_section_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_spread_mode_enum.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language_enum.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_sentence_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode_enum.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_book_entry_read_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_book_entry_unavailable_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_no_reply_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_cfi_parse_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_footnote_load_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_render_failed_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_section_text_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/repositories/reader_core_repository.dart';
export 'package:novel_glide_renderer/src/reader/domain/repositories/reader_highlight_repository.dart';
export 'package:novel_glide_renderer/src/reader/domain/repositories/reader_snapshot_repository.dart';
export 'package:novel_glide_renderer/src/reader/reader_bridge_bundle.dart';
export 'package:novel_glide_renderer/src/reader/reader_bridge_factory.dart';
export 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_language_enum.dart';
