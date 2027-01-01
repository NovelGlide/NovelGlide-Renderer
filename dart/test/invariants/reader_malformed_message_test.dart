// A message whose payload can't be read never reaches a listener, as a value or
// as an error, on any Stream that reads one. `chapterLoadFailed` isn't here: a
// cause it can't read is an unknown one, which its own test covers.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/footnote/data/repositories/footnote_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/repositories/highlight_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/image_tap/data/repositories/image_tap_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/repositories/lookup_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/repositories/read_aloud_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/repositories/reading_aid_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reading_position/data/repositories/reading_position_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/repositories/screen_reader_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/search/data/repositories/search_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/text_style/data/repositories/text_style_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/wide_content/data/repositories/wide_content_repository_impl.dart';

import '../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;

  setUp(() => dataSource = MockBridgeWebViewDataSource());

  final Map<String, Stream<Object?> Function()> streamsByRoute =
      <String, Stream<Object?> Function()>{
        'setState': () => ReadingPositionRepositoryImpl(dataSource).onSetState,
        'setWritingMode': () =>
            ReadingPositionRepositoryImpl(dataSource).onSetWritingMode,
        'navigationLanded': () =>
            ReadingPositionRepositoryImpl(dataSource).onNavigationLanded,
        'layoutSettled': () =>
            ReadingPositionRepositoryImpl(dataSource).onLayoutSettled,
        'setBookScript': () =>
            ReadingAidRepositoryImpl(dataSource).onSetBookScript,
        'setSearchResultList': () =>
            SearchRepositoryImpl(dataSource).onSetSearchResultList,
        'onWordTapped': () => LookupRepositoryImpl(dataSource).onWordTapped,
        'onHighlightTapped': () =>
            HighlightRepositoryImpl(dataSource).onHighlightTapped,
        'onTextSelected': () =>
            HighlightRepositoryImpl(dataSource).onTextSelected,
        'footnoteClick': () =>
            FootnoteRepositoryImpl(dataSource).onFootnoteClick,
        'imageClick': () => ImageTapRepositoryImpl(dataSource).onImageClick,
        'wideContentClick': () =>
            WideContentRepositoryImpl(dataSource).onWideContentClick,
        'screenReaderPages': () =>
            ScreenReaderRepositoryImpl(dataSource).onPagesChanged,
        'readAloudPageTurns': () =>
            ReadAloudRepositoryImpl(dataSource).onReadAloudPageTurns,
        'narrationCurrentSection': () =>
            ReadAloudRepositoryImpl(dataSource).onCurrentSection,
        'setMinLineHeightScale': () =>
            TextStyleRepositoryImpl(dataSource).onSetMinLineHeightScale,
      };

  /// Every field that may be missing, as a type it never has. The other
  /// payloads can't be read because their required fields are missing.
  const Map<String, dynamic> wrongTypes = <String, dynamic>{
    'atStart': 'yes',
    'cfi': 1,
    'id': 1,
    'isVerticalRl': 'yes',
    'minLineHeightScale': '1',
    'script': 1,
    'sectionHref': 1,
    'src': 1,
  };

  for (final MapEntry<String, Stream<Object?> Function()> entry
      in streamsByRoute.entries) {
    test(
      '`${entry.key}` with a payload that cannot be read is dropped',
      () async {
        final List<Object?> heard = <Object?>[];
        entry.value().listen(heard.add, onError: heard.add);

        dataSource.addMessage(entry.key, wrongTypes);
        await dataSource.closeReader();

        expect(heard, isEmpty);
      },
    );
  }
}
