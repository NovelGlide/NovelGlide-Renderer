// 〈閱讀器〉註腳: the renderer starts fetching the note when the link is tapped,
// so getFootnote sends nothing; it only listens for that href's reply.

import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_core_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_footnote_load_exception.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../../../helpers/reader_mocks.dart';

class _MockWebViewController extends Mock implements WebViewController {}

class _BridgeDataSource extends MockReaderWebViewDataSource {
  final StreamController<ReaderFootnoteEntity> content =
      StreamController<ReaderFootnoteEntity>.broadcast();
  final StreamController<String> failed = StreamController<String>.broadcast();

  @override
  Stream<ReaderFootnoteEntity> get onFootnoteContent => content.stream;

  @override
  Stream<String> get onFootnoteContentFailed => failed.stream;
}

const ReaderFootnoteEntity _note = ReaderFootnoteEntity(
  runs: <ReaderRubyRunEntity>[
    ReaderRubyRunEntity(text: 'The note.', reading: ''),
  ],
  href: 'notes.xhtml#fn1',
  isTargetOnPage: true,
);

void main() {
  late _BridgeDataSource dataSource;
  late ReaderCoreWebViewRepositoryImpl repo;

  setUpAll(() {
    registerFallbackValue(const ReaderWebMessageDto(route: 'test'));
  });

  setUp(() {
    dataSource = _BridgeDataSource();
    repo = ReaderCoreWebViewRepositoryImpl(
      _MockWebViewController(),
      dataSource,
      MockReaderServerRepository(),
    );
  });

  group('getFootnote', () {
    test('[行為2] answers the content that names its href', () async {
      final Future<ReaderFootnoteEntity> result = repo.getFootnote(
        'notes.xhtml#fn1',
      );

      dataSource.content.add(_note);

      expect(await result, _note);
    });

    test(
      '[行為2] sends nothing to the renderer: it is already fetching',
      () async {
        final Future<ReaderFootnoteEntity> result = repo.getFootnote(
          'notes.xhtml#fn1',
        );
        dataSource.content.add(_note);
        await result;

        verifyNever(() => dataSource.send(any()));
      },
    );

    test(
      '[行為6] a reply for another href is not this note: it keeps waiting',
      () async {
        final Future<ReaderFootnoteEntity> result = repo.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource.content.add(
          const ReaderFootnoteEntity(
            runs: <ReaderRubyRunEntity>[],
            href: 'notes.xhtml#fn2',
            isTargetOnPage: false,
          ),
        );
        dataSource.content.add(_note);

        expect(await result, _note);
      },
    );

    test(
      '[行為3] throws ReaderFootnoteLoadException when the renderer says it could not load that href',
      () async {
        final Future<ReaderFootnoteEntity> result = repo.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource.failed.add('notes.xhtml#fn1');

        await expectLater(result, throwsA(isA<ReaderFootnoteLoadException>()));
      },
    );

    test('[行為6] the failure of another href is ignored', () async {
      final Future<ReaderFootnoteEntity> result = repo.getFootnote(
        'notes.xhtml#fn1',
      );

      dataSource.failed.add('notes.xhtml#fn2');
      dataSource.content.add(_note);

      expect(await result, _note);
    });

    test(
      '[行為4修訂5] the first terminal message wins: a failure then a content is the failure',
      () async {
        final Future<ReaderFootnoteEntity> result = repo.getFootnote(
          'notes.xhtml#fn1',
        );
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<ReaderFootnoteLoadException>()),
        );

        dataSource.failed.add('notes.xhtml#fn1');
        dataSource.content.add(_note);

        await expectation;
      },
    );

    test(
      '[行為4修訂5] the first terminal message wins: a content then a failure is the content',
      () async {
        final Future<ReaderFootnoteEntity> result = repo.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource.content.add(_note);
        dataSource.failed.add('notes.xhtml#fn1');

        expect(await result, _note);
      },
    );

    test('[行為5] stops listening on both streams after an answer', () async {
      final Future<ReaderFootnoteEntity> result = repo.getFootnote(
        'notes.xhtml#fn1',
      );
      expect(dataSource.content.hasListener, isTrue);
      expect(dataSource.failed.hasListener, isTrue);

      dataSource.content.add(_note);
      await result;

      expect(dataSource.content.hasListener, isFalse);
      expect(dataSource.failed.hasListener, isFalse);
    });

    test('[行為3] stops listening after a failure too', () async {
      final Future<ReaderFootnoteEntity> result = repo.getFootnote(
        'notes.xhtml#fn1',
      );
      final Future<void> expectation = expectLater(
        result,
        throwsA(isA<ReaderFootnoteLoadException>()),
      );

      dataSource.failed.add('notes.xhtml#fn1');
      await expectation;

      expect(dataSource.content.hasListener, isFalse);
      expect(dataSource.failed.hasListener, isFalse);
    });

    test(
      '[行為4] no reply for 60 seconds is a ReaderFootnoteLoadException (not ReaderBridgeNoReplyException), and listening stops',
      () async {
        late Future<ReaderFootnoteEntity> result;
        bool listeningAt59 = false;
        bool listeningAt60 = true;
        final _BridgeDataSource zoned = _BridgeDataSource();

        fakeAsync((FakeAsync async) {
          result = ReaderCoreWebViewRepositoryImpl(
            _MockWebViewController(),
            zoned,
            MockReaderServerRepository(),
          ).getFootnote('notes.xhtml#fn1');
          result.ignore();

          async
            ..elapse(const Duration(seconds: 59))
            ..flushMicrotasks();
          listeningAt59 = zoned.content.hasListener;

          async
            ..elapse(const Duration(seconds: 1))
            ..flushMicrotasks();
          listeningAt60 = zoned.content.hasListener;
        });

        expect(listeningAt59, isTrue);
        expect(listeningAt60, isFalse);
        await expectLater(
          result,
          throwsA(
            allOf(
              isA<ReaderFootnoteLoadException>(),
              isNot(isA<ReaderBridgeNoReplyException>()),
            ),
          ),
        );
        expect(zoned.failed.hasListener, isFalse);
      },
    );

    for (final (String label, bool closesContent, bool closesFailed)
        in <(String, bool, bool)>[
          ('content stream', true, false),
          ('failed stream', false, true),
          ('content and failed streams', true, true),
        ]) {
      test('fails at once when the reader closes the $label, and listening '
          'stops', () async {
        final Future<void> expectation = expectLater(
          repo
              .getFootnote('notes.xhtml#fn1')
              .timeout(const Duration(seconds: 1)),
          throwsA(isA<ReaderFootnoteLoadException>()),
        );

        if (closesContent) {
          unawaited(dataSource.content.close());
        }
        if (closesFailed) {
          unawaited(dataSource.failed.close());
        }
        await expectation;

        expect(dataSource.content.hasListener, isFalse);
        expect(dataSource.failed.hasListener, isFalse);
      });
    }

    test('a reply that came before the close still wins', () async {
      final Future<ReaderFootnoteEntity> result = repo.getFootnote(
        'notes.xhtml#fn1',
      );

      dataSource.content.add(_note);
      unawaited(dataSource.content.close());
      unawaited(dataSource.failed.close());

      expect(await result, _note);
    });
  });
}
