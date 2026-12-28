/// A Flutter plugin that hosts the NovelGlide renderer in a WebView and gives
/// Dart a typed interface to it.
///
/// Start at [ReaderBridgeFactory]: make one for the life of the app, call
/// [ReaderBridgeFactory.createBundle] for each book that opens, and put the
/// bundle's WebView controller in a `WebViewWidget`.
library;

export 'package:novel_glide_renderer/src/bridge/domain/exceptions/bridge_cfi_parse_exception.dart';
export 'package:novel_glide_renderer/src/bridge/domain/exceptions/bridge_exception.dart';
export 'package:novel_glide_renderer/src/bridge/domain/exceptions/bridge_no_reply_exception.dart';
export 'package:novel_glide_renderer/src/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
export 'package:novel_glide_renderer/src/column_layout/domain/entities/column_layout_spread_mode_enum.dart';
export 'package:novel_glide_renderer/src/column_layout/domain/repositories/column_layout_repository.dart';
export 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
export 'package:novel_glide_renderer/src/epub_cfi/domain/services/epub_cfi_parser.dart';
export 'package:novel_glide_renderer/src/footnote/domain/entities/footnote_entity.dart';
export 'package:novel_glide_renderer/src/footnote/domain/exceptions/footnote_load_exception.dart';
export 'package:novel_glide_renderer/src/footnote/domain/repositories/footnote_repository.dart';
export 'package:novel_glide_renderer/src/highlight/domain/entities/highlight_entity.dart';
export 'package:novel_glide_renderer/src/highlight/domain/entities/highlight_style_enum.dart';
export 'package:novel_glide_renderer/src/highlight/domain/entities/highlight_text_selection_entity.dart';
export 'package:novel_glide_renderer/src/highlight/domain/repositories/highlight_repository.dart';
export 'package:novel_glide_renderer/src/image_tap/domain/repositories/image_tap_repository.dart';
export 'package:novel_glide_renderer/src/lookup/domain/entities/lookup_rect_entity.dart';
export 'package:novel_glide_renderer/src/lookup/domain/entities/lookup_word_language_enum.dart';
export 'package:novel_glide_renderer/src/lookup/domain/entities/lookup_word_sentence_entity.dart';
export 'package:novel_glide_renderer/src/lookup/domain/entities/lookup_word_tapped_entity.dart';
export 'package:novel_glide_renderer/src/lookup/domain/repositories/lookup_repository.dart';
export 'package:novel_glide_renderer/src/nearby_page/domain/entities/nearby_page_picture_entity.dart';
export 'package:novel_glide_renderer/src/nearby_page/domain/repositories/nearby_page_snapshot_repository.dart';
export 'package:novel_glide_renderer/src/page_navigation/domain/repositories/page_navigation_repository.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_element_range_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_page_turn_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_page_turns_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_sentence_before_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_sentence_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_sentences_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_spine_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/entities/read_aloud_spine_section_entity.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/exceptions/read_aloud_section_text_exception.dart';
export 'package:novel_glide_renderer/src/read_aloud/domain/repositories/read_aloud_repository.dart';
export 'package:novel_glide_renderer/src/reader/data/data_sources/reader_book_entry_data_source.dart';
export 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_book_entry_read_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_book_entry_unavailable_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_render_failed_exception.dart';
export 'package:novel_glide_renderer/src/reader/domain/repositories/reader_core_repository.dart';
export 'package:novel_glide_renderer/src/reader/reader_bridge_bundle.dart';
export 'package:novel_glide_renderer/src/reader/reader_bridge_factory.dart';
export 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_book_script_enum.dart';
export 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_language_enum.dart';
export 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';
export 'package:novel_glide_renderer/src/reading_aid/domain/repositories/reading_aid_repository.dart';
export 'package:novel_glide_renderer/src/reading_position/domain/entities/reading_position_state_entity.dart';
export 'package:novel_glide_renderer/src/reading_position/domain/repositories/reading_position_repository.dart';
export 'package:novel_glide_renderer/src/ruby/domain/entities/ruby_run_entity.dart';
export 'package:novel_glide_renderer/src/search/domain/entities/search_result_entity.dart';
export 'package:novel_glide_renderer/src/search/domain/repositories/search_repository.dart';
export 'package:novel_glide_renderer/src/text_mark/domain/repositories/text_mark_repository.dart';
export 'package:novel_glide_renderer/src/text_style/domain/repositories/text_style_repository.dart';
