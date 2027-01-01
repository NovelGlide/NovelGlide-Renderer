/// A Flutter plugin that hosts the NovelGlide renderer in a WebView and gives
/// Dart a typed interface to it.
///
/// Start at [ReaderBridgeFactory]: make one for the life of the app, call
/// [ReaderBridgeFactory.createBundle] for each book that opens, and put the
/// bundle's WebView controller in a `WebViewWidget`.
library;

export 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_cfi_parse_exception.dart';
export 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_exception.dart';
export 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_no_reply_exception.dart';
export 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
export 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
export 'package:novel_glide_renderer/src/core/epub_cfi/domain/services/epub_cfi_parser.dart';
export 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';
export 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';
export 'package:novel_glide_renderer/src/features/column_layout/domain/repositories/column_layout_repository.dart';
export 'package:novel_glide_renderer/src/features/footnote/domain/entities/footnote_entity.dart';
export 'package:novel_glide_renderer/src/features/footnote/domain/exceptions/footnote_load_exception.dart';
export 'package:novel_glide_renderer/src/features/footnote/domain/repositories/footnote_repository.dart';
export 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_entity.dart';
export 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_style_enum.dart';
export 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_text_selection_entity.dart';
export 'package:novel_glide_renderer/src/features/highlight/domain/repositories/highlight_repository.dart';
export 'package:novel_glide_renderer/src/features/image_tap/domain/repositories/image_tap_repository.dart';
export 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_book_word_entity.dart';
export 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_inner_word_entity.dart';
export 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_rect_entity.dart';
export 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';
export 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_sentence_entity.dart';
export 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_tapped_entity.dart';
export 'package:novel_glide_renderer/src/features/lookup/domain/repositories/lookup_repository.dart';
export 'package:novel_glide_renderer/src/features/page_navigation/domain/repositories/page_navigation_repository.dart';
export 'package:novel_glide_renderer/src/features/page_number/domain/repositories/page_number_repository.dart';
export 'package:novel_glide_renderer/src/features/page_preload/domain/entities/page_preload_picture_entity.dart';
export 'package:novel_glide_renderer/src/features/page_preload/domain/repositories/page_preload_repository.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_element_range_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turn_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turns_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_reading_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_before_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentences_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_section_entity.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/exceptions/read_aloud_section_text_exception.dart';
export 'package:novel_glide_renderer/src/features/read_aloud/domain/repositories/read_aloud_repository.dart';
export 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_book_entry_data_source.dart';
export 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
export 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_book_entry_read_exception.dart';
export 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_book_entry_unavailable_exception.dart';
export 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_render_failed_exception.dart';
export 'package:novel_glide_renderer/src/features/reader/domain/repositories/reader_core_repository.dart';
export 'package:novel_glide_renderer/src/features/reader/reader_bridge_bundle.dart';
export 'package:novel_glide_renderer/src/features/reader/reader_bridge_factory.dart';
export 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_book_script_enum.dart';
export 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';
export 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';
export 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';
export 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';
export 'package:novel_glide_renderer/src/features/reading_aid/domain/repositories/reading_aid_repository.dart';
export 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_state_entity.dart';
export 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_viewport_size_entity.dart';
export 'package:novel_glide_renderer/src/features/reading_position/domain/repositories/reading_position_repository.dart';
export 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_page_entity.dart';
export 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_entity.dart';
export 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_kind_enum.dart';
export 'package:novel_glide_renderer/src/features/screen_reader/domain/repositories/screen_reader_repository.dart';
export 'package:novel_glide_renderer/src/features/search/domain/entities/search_result_entity.dart';
export 'package:novel_glide_renderer/src/features/search/domain/repositories/search_repository.dart';
export 'package:novel_glide_renderer/src/features/text_mark/domain/entities/text_mark_repainted_pages_entity.dart';
export 'package:novel_glide_renderer/src/features/text_mark/domain/repositories/text_mark_repository.dart';
export 'package:novel_glide_renderer/src/features/text_style/domain/repositories/text_style_repository.dart';
export 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_entity.dart';
export 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_kind_enum.dart';
export 'package:novel_glide_renderer/src/features/wide_content/domain/repositories/wide_content_repository.dart';
