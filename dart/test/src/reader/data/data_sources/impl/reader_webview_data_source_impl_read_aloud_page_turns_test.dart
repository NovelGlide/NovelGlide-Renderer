// The `readAloudPageTurns` message as ReaderWebViewDataSourceImpl
// (lib/src/reader/data/data_sources/impl/reader_webview_data_source_impl.dart)
// receives it from the renderer.
//
// A tag in a test name names the behaviour it pins:
// - [D3] the message reaches `onReadAloudPageTurns` as its DTO.
// - [D4] a malformed message is refused the way the data source refuses
//   every other malformed reply, and never reaches the stream.
// - [D6] the stream ends when the reader closes.
//
// Techniques: contract (the literal wire object), equivalence partitioning
// (well-formed / malformed, one key missing per row).

import 'dart:async';
import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/impl/reader_webview_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turn_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source.dart';
import 'package:webview_flutter/webview_flutter.dart';

class _MockWebViewController extends Mock implements WebViewController {}

class _MockWebViewSnapshot extends Mock implements WebViewSnapshotDataSource {}

class _MockScrollLock extends Mock implements IosWebViewScrollLockDataSource {}

class _MockSelectionMenu extends Mock
    implements IosWebViewSelectionMenuDataSource {}

/// Upper bound on waiting for a message that is expected to arrive.
const Duration _routeEventTimeout = Duration(seconds: 1);

/// A well-formed message; each malformed row changes one thing in it.
Map<String, dynamic> _buildGoodMessage() => <String, dynamic>{
  'startCfi': 'epubcfi(/6/4!/4/2/1:4)',
  'endCfi': 'epubcfi(/6/4!/4/2/1:8)',
  'length': 4,
  'turns': <Map<String, dynamic>>[
    <String, dynamic>{'offset': 2, 'pageStartCfi': 'epubcfi(/6/4!/4/2/1:6)'},
  ],
};

/// [_buildGoodMessage] without [key].
Map<String, dynamic> _buildGoodMessageWithout(String key) =>
    _buildGoodMessage()..remove(key);

/// [_buildGoodMessage] whose one turn lacks [key].
Map<String, dynamic> _buildGoodMessageWithTurnWithout(String key) =>
    _buildGoodMessage()
      ..['turns'] = <Map<String, dynamic>>[
        <String, dynamic>{'offset': 2, 'pageStartCfi': 'epubcfi(/6/4!/4/2/1:6)'}
          ..remove(key),
      ];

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

  void send(Map<String, dynamic> data) {
    onMessageReceived(
      JavaScriptMessage(
        message: jsonEncode(<String, dynamic>{
          'route': 'readAloudPageTurns',
          'data': data,
        }),
      ),
    );
  }

  void sendRaw(String rawDataJson) {
    onMessageReceived(
      JavaScriptMessage(
        message: '{"route":"readAloudPageTurns","data":$rawDataJson}',
      ),
    );
  }

  group('ReaderWebViewDataSourceImpl — readAloudPageTurns', () {
    test('[D3] passes the decoded message on', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final Future<ReaderReadAloudPageTurnsDto> future = dataSource
          .onReadAloudPageTurns
          .first
          .timeout(_routeEventTimeout);

      send(_buildGoodMessage());

      await expectLater(
        future,
        completion(
          const ReaderReadAloudPageTurnsDto(
            startCfi: 'epubcfi(/6/4!/4/2/1:4)',
            endCfi: 'epubcfi(/6/4!/4/2/1:8)',
            length: 4,
            turns: <ReaderReadAloudPageTurnDto>[
              ReaderReadAloudPageTurnDto(
                offset: 2,
                pageStartCfi: 'epubcfi(/6/4!/4/2/1:6)',
              ),
            ],
          ),
        ),
      );
    });

    test('[D4] a payload that is not an object is dropped without '
        'throwing', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final List<ReaderReadAloudPageTurnsDto> received =
          <ReaderReadAloudPageTurnsDto>[];
      dataSource.onReadAloudPageTurns.listen(received.add);

      expect(() => sendRaw('7'), returnsNormally);
      await pumpEventQueue();

      expect(received, isEmpty);
    });

    // A message missing a key, or with a key of the wrong type, is out of step
    // with this build: refused like the other malformed replies, never read
    // as "no page turns".
    for (final MapEntry<String, Map<String, dynamic>> row
        in <String, Map<String, dynamic>>{
          'no startCfi': _buildGoodMessageWithout('startCfi'),
          'no endCfi': _buildGoodMessageWithout('endCfi'),
          'no length': _buildGoodMessageWithout('length'),
          'no turns': _buildGoodMessageWithout('turns'),
          'a turn without its offset': _buildGoodMessageWithTurnWithout(
            'offset',
          ),
          'a turn without its pageStartCfi': _buildGoodMessageWithTurnWithout(
            'pageStartCfi',
          ),
          'a length written as text': _buildGoodMessage()..['length'] = '4',
          'a numeric startCfi': _buildGoodMessage()..['startCfi'] = 4,
        }.entries) {
      test('[D4] a message with ${row.key} never reaches the stream', () async {
        final ReaderWebViewDataSourceImpl dataSource = build();
        final List<ReaderReadAloudPageTurnsDto> received =
            <ReaderReadAloudPageTurnsDto>[];
        dataSource.onReadAloudPageTurns.listen(received.add);

        expect(() => send(row.value), throwsA(isA<TypeError>()));
        await pumpEventQueue();

        expect(received, isEmpty);
      });
    }

    test('[D6] the stream ends when the reader closes', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final Completer<void> ended = Completer<void>();
      final StreamSubscription<ReaderReadAloudPageTurnsDto> subscription =
          dataSource.onReadAloudPageTurns.listen(null, onDone: ended.complete);

      await dataSource.dispose();
      await pumpEventQueue();

      expect(ended.isCompleted, isTrue);
      await subscription.cancel();
    });
  });
}
