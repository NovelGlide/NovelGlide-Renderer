import 'dart:async';
import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/impl/reader_webview_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source.dart';
import 'package:webview_flutter/webview_flutter.dart';

class _MockWebViewController extends Mock implements WebViewController {}

class _MockWebViewSnapshot extends Mock implements WebViewSnapshotDataSource {}

class _MockScrollLock extends Mock implements IosWebViewScrollLockDataSource {}

class _MockSelectionMenu extends Mock
    implements IosWebViewSelectionMenuDataSource {}

const List<ReaderRubyRunEntity> _runs = <ReaderRubyRunEntity>[
  ReaderRubyRunEntity(text: '漢字', reading: 'かんじ'),
  ReaderRubyRunEntity(text: 'body', reading: ''),
];

void main() {
  late _MockWebViewController controller;
  late _MockScrollLock scrollLockHolder;
  late void Function(JavaScriptMessage) onMessageReceived;

  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    registerFallbackValue(Uri.parse('http://localhost:8080/'));
    registerFallbackValue(const Color(0x00000000));
    registerFallbackValue(JavaScriptMode.unrestricted);
  });

  setUp(() {
    controller = _MockWebViewController();
    final _MockScrollLock scrollLock = _MockScrollLock();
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
    scrollLockHolder = scrollLock;
  });

  ReaderWebViewDataSourceImpl build() {
    final ReaderWebViewDataSourceImpl instance = ReaderWebViewDataSourceImpl(
      controller,
      _MockWebViewSnapshot(),
      scrollLockHolder,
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

  void send(String route, Map<String, dynamic> data) {
    onMessageReceived(
      JavaScriptMessage(
        message: jsonEncode(<String, dynamic>{'route': route, 'data': data}),
      ),
    );
  }

  group('ReaderWebViewDataSourceImpl footnote messages', () {
    test(
      '[行為1] `footnoteClick` carries only the href, on its own stream',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = build();
        final Future<String> click = dataSource.onFootnoteClick.first;

        send('footnoteClick', <String, dynamic>{'href': 'notes.xhtml#fn1'});

        expect(await click, 'notes.xhtml#fn1');
      },
    );

    test(
      '[行為2] `footnoteContent` maps runs, href and isTargetOnPage, both answers',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = build();
        final List<ReaderFootnoteEntity> received = <ReaderFootnoteEntity>[];
        final StreamSubscription<ReaderFootnoteEntity> sub = dataSource
            .onFootnoteContent
            .listen(received.add);

        send('footnoteContent', <String, dynamic>{
          'runs': <Map<String, dynamic>>[
            <String, dynamic>{'text': '漢字', 'reading': 'かんじ'},
            <String, dynamic>{'text': 'body', 'reading': null},
          ],
          'href': 'notes.xhtml#fn1',
          'isTargetOnPage': false,
        });
        send('footnoteContent', <String, dynamic>{
          'runs': <Map<String, dynamic>>[
            <String, dynamic>{'text': '漢字', 'reading': 'かんじ'},
            <String, dynamic>{'text': 'body', 'reading': null},
          ],
          'href': 'notes.xhtml#fn2',
          'isTargetOnPage': true,
        });
        await pumpEventQueue();

        expect(received, const <ReaderFootnoteEntity>[
          ReaderFootnoteEntity(
            runs: _runs,
            href: 'notes.xhtml#fn1',
            isTargetOnPage: false,
          ),
          ReaderFootnoteEntity(
            runs: _runs,
            href: 'notes.xhtml#fn2',
            isTargetOnPage: true,
          ),
        ]);
        await sub.cancel();
      },
    );

    test(
      '[行為3] `footnoteContentFailed` carries the href, on its own stream',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = build();
        final Future<String> failed = dataSource.onFootnoteContentFailed.first;

        send('footnoteContentFailed', <String, dynamic>{
          'href': 'notes.xhtml#fn1',
        });

        expect(await failed, 'notes.xhtml#fn1');
      },
    );

    test('[行為2] [行為3] the three messages stay on their own streams', () async {
      final ReaderWebViewDataSourceImpl dataSource = build();
      final List<String> clicks = <String>[];
      final List<ReaderFootnoteEntity> contents = <ReaderFootnoteEntity>[];
      final List<String> failures = <String>[];
      final List<StreamSubscription<Object>> subs =
          <StreamSubscription<Object>>[
            dataSource.onFootnoteClick.listen(clicks.add),
            dataSource.onFootnoteContent.listen(contents.add),
            dataSource.onFootnoteContentFailed.listen(failures.add),
          ];

      send('footnoteClick', <String, dynamic>{'href': 'a'});
      await pumpEventQueue();

      expect(clicks, <String>['a']);
      expect(contents, isEmpty);
      expect(failures, isEmpty);
      for (final StreamSubscription<Object> sub in subs) {
        await sub.cancel();
      }
    });

    test(
      '[行為9] a malformed `footnoteContent` (no isTargetOnPage) throws a TypeError out of the channel callback and emits no stream event, like every other route',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = build();
        final List<ReaderFootnoteEntity> received = <ReaderFootnoteEntity>[];
        final StreamSubscription<ReaderFootnoteEntity> sub = dataSource
            .onFootnoteContent
            .listen(received.add);

        expect(
          () => send('footnoteContent', <String, dynamic>{
            'runs': <Map<String, dynamic>>[],
            'href': 'h',
          }),
          throwsA(isA<TypeError>()),
        );
        await pumpEventQueue();
        expect(received, isEmpty);
        await sub.cancel();
      },
    );
  });
}
