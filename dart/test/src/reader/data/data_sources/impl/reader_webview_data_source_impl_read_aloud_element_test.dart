// The `readAloudElementRanges` and `readAloudOffsetInRange` replies as
// ReaderWebViewDataSourceImpl
// (lib/src/reader/data/data_sources/impl/reader_webview_data_source_impl.dart)
// receives them from the renderer.
//
// A tag in a test name names the behaviour it pins:
// - [D7] a `readAloudElementRanges` reply reaches `onReadAloudElementRanges`
//   as its DTO, nulls kept in place.
// - [D8] a `readAloudOffsetInRange` reply reaches `onReadAloudOffsetInRange`
//   as its DTO.
// - [D4] a malformed reply never reaches its stream.
// - [D6] both streams end when the reader closes.
//
// Techniques: contract (the literal wire object), equivalence partitioning
// (well-formed / malformed).

import 'dart:async';
import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/impl/reader_webview_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source.dart';
import 'package:webview_flutter/webview_flutter.dart';

class _MockWebViewController extends Mock implements WebViewController {}

class _MockWebViewSnapshot extends Mock implements WebViewSnapshotDataSource {}

class _MockScrollLock extends Mock implements IosWebViewScrollLockDataSource {}

class _MockSelectionMenu extends Mock
    implements IosWebViewSelectionMenuDataSource {}

/// Upper bound on waiting for a message that is expected to arrive.
const Duration _routeEventTimeout = Duration(seconds: 1);

void main() {
  late _MockWebViewController controller;
  late _MockScrollLock scrollLock;
  late void Function(JavaScriptMessage) onMessageReceived;

  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    registerFallbackValue(Uri.parse('http://localhost:8080/'));
    registerFallbackValue(const Color(0x00000000));
    registerFallbackValue(JavaScriptMode.unrestricted);
  });

  setUp(() {
    controller = _MockWebViewController();
    scrollLock = _MockScrollLock();
    when(
      () => scrollLock.disableScroll(
        webViewIdentifier: any(named: 'webViewIdentifier'),
      ),
    ).thenAnswer((_) async {});
    when(() => controller.enableZoom(any())).thenAnswer((_) async {});
    when(() => controller.setBackgroundColor(any())).thenAnswer((_) async {});
    when(() => controller.setJavaScriptMode(any())).thenAnswer((_) async {});
    when(
      () => controller.addJavaScriptChannel(
        any(),
        onMessageReceived: any(named: 'onMessageReceived'),
      ),
    ).thenAnswer((_) async {});
    when(() => controller.loadRequest(any())).thenAnswer((_) async {});
    when(
      () => controller.removeJavaScriptChannel(any()),
    ).thenAnswer((_) async {});
    when(() => controller.runJavaScript(any())).thenAnswer((_) async {});
  });

  /// Builds the data source and captures the channel callback it registered,
  /// the only way a test can stand in for the renderer.
  ReaderWebViewDataSourceImpl build() {
    final ReaderWebViewDataSourceImpl instance = ReaderWebViewDataSourceImpl(
      controller,
      _MockWebViewSnapshot(),
      scrollLock,
      _MockSelectionMenu(),
    );
    onMessageReceived =
        verify(
              () => controller.addJavaScriptChannel(
                any(),
                onMessageReceived: captureAny(named: 'onMessageReceived'),
              ),
            ).captured.last
            as void Function(JavaScriptMessage);
    return instance;
  }

  void send(String route, Object? data) {
    onMessageReceived(
      JavaScriptMessage(
        message: jsonEncode(<String, dynamic>{'route': route, 'data': data}),
      ),
    );
  }

  group('ReaderWebViewDataSourceImpl — readAloudElementRanges', () {
    test('[D7] passes the decoded reply on, a null range kept in its '
        'place', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final Future<ReaderReadAloudElementRangesDto> future = dataSource
          .onReadAloudElementRanges
          .first
          .timeout(_routeEventTimeout);

      send('readAloudElementRanges', <String, dynamic>{
        'requestId': '3',
        'ranges': <Map<String, dynamic>?>[
          null,
          <String, dynamic>{
            'elementId': 'p2',
            'startCfi': 'epubcfi(/6/4!/4/4/1:0)',
            'endCfi': 'epubcfi(/6/4!/4/4/1:9)',
            'length': 9,
          },
        ],
      });

      await expectLater(
        future,
        completion(
          const ReaderReadAloudElementRangesDto(
            requestId: '3',
            ranges: <ReaderReadAloudElementRangeDto?>[
              null,
              ReaderReadAloudElementRangeDto(
                elementId: 'p2',
                startCfi: 'epubcfi(/6/4!/4/4/1:0)',
                endCfi: 'epubcfi(/6/4!/4/4/1:9)',
                length: 9,
              ),
            ],
          ),
        ),
      );
    });

    test('[D4] a range without its length never reaches the stream', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final List<ReaderReadAloudElementRangesDto> received =
          <ReaderReadAloudElementRangesDto>[];
      dataSource.onReadAloudElementRanges.listen(received.add);

      expect(
        () => send('readAloudElementRanges', <String, dynamic>{
          'requestId': '3',
          'ranges': <Map<String, dynamic>>[
            <String, dynamic>{
              'elementId': 'p2',
              'startCfi': 'epubcfi(/6/4!/4/4/1:0)',
              'endCfi': 'epubcfi(/6/4!/4/4/1:9)',
            },
          ],
        }),
        throwsA(isA<TypeError>()),
      );
      await pumpEventQueue();

      expect(received, isEmpty);
    });

    test('[D4] a payload that is not an object is dropped without '
        'throwing', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final List<ReaderReadAloudElementRangesDto> received =
          <ReaderReadAloudElementRangesDto>[];
      dataSource.onReadAloudElementRanges.listen(received.add);

      expect(() => send('readAloudElementRanges', 7), returnsNormally);
      await pumpEventQueue();

      expect(received, isEmpty);
    });
  });

  group('ReaderWebViewDataSourceImpl — readAloudOffsetInRange', () {
    test('[D8] passes the decoded reply on', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final Future<ReaderReadAloudOffsetInRangeDto> future = dataSource
          .onReadAloudOffsetInRange
          .first
          .timeout(_routeEventTimeout);

      send('readAloudOffsetInRange', <String, dynamic>{
        'requestId': '4',
        'offset': 6,
      });

      await expectLater(
        future,
        completion(
          const ReaderReadAloudOffsetInRangeDto(requestId: '4', offset: 6),
        ),
      );
    });

    test('[D4] an offset written as text never reaches the stream', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final List<ReaderReadAloudOffsetInRangeDto> received =
          <ReaderReadAloudOffsetInRangeDto>[];
      dataSource.onReadAloudOffsetInRange.listen(received.add);

      expect(
        () => send('readAloudOffsetInRange', <String, dynamic>{
          'requestId': '4',
          'offset': '6',
        }),
        throwsA(isA<TypeError>()),
      );
      await pumpEventQueue();

      expect(received, isEmpty);
    });
  });

  test('[D6] both streams end when the reader closes', () async {
    final ReaderWebViewDataSourceImpl dataSource = build();
    final Completer<void> rangesEnded = Completer<void>();
    final Completer<void> offsetEnded = Completer<void>();
    final StreamSubscription<ReaderReadAloudElementRangesDto> ranges =
        dataSource.onReadAloudElementRanges.listen(
          null,
          onDone: rangesEnded.complete,
        );
    final StreamSubscription<ReaderReadAloudOffsetInRangeDto> offset =
        dataSource.onReadAloudOffsetInRange.listen(
          null,
          onDone: offsetEnded.complete,
        );

    await dataSource.dispose();
    await pumpEventQueue();

    expect(rangesEnded.isCompleted, isTrue);
    expect(offsetEnded.isCompleted, isTrue);
    await ranges.cancel();
    await offset.cancel();
  });
}
