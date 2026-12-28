// 〈閱讀器〉註腳: the renderer starts fetching the note when the link is tapped,
// so getFootnote sends nothing; it only listens for that href's reply.

import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/features/footnote/data/repositories/footnote_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/entities/footnote_entity.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/exceptions/footnote_load_exception.dart';

import '../../../../../helpers/reader_mocks.dart';

/// The renderer's `footnoteContent` message for the note at [href].
Map<String, dynamic> _buildContent(String href, {String text = 'The note.'}) =>
    <String, dynamic>{
      'runs': <Map<String, dynamic>>[
        <String, dynamic>{'text': text, 'reading': null},
      ],
      'href': href,
      'isTargetOnPage': true,
    };

const FootnoteEntity _note = FootnoteEntity(
  runs: <RubyRunEntity>[RubyRunEntity(text: 'The note.', reading: '')],
  href: 'notes.xhtml#fn1',
  isTargetOnPage: true,
);

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late FootnoteRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const BridgeMessageDto(route: 'test'));
  });

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = FootnoteRepositoryImpl(dataSource);
  });

  group('getFootnote', () {
    test('[行為2] answers the content that names its href', () async {
      final Future<FootnoteEntity> result = repository.getFootnote(
        'notes.xhtml#fn1',
      );

      dataSource.addMessage(
        'footnoteContent',
        _buildContent('notes.xhtml#fn1'),
      );

      expect(await result, _note);
    });

    test(
      '[行為2] sends nothing to the renderer: it is already fetching',
      () async {
        final Future<FootnoteEntity> result = repository.getFootnote(
          'notes.xhtml#fn1',
        );
        dataSource.addMessage(
          'footnoteContent',
          _buildContent('notes.xhtml#fn1'),
        );
        await result;

        verifyNever(() => dataSource.send(any()));
      },
    );

    test(
      '[行為6] a reply for another href is not this note: it keeps waiting',
      () async {
        final Future<FootnoteEntity> result = repository.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource.addMessage(
          'footnoteContent',
          _buildContent('notes.xhtml#fn2'),
        );
        dataSource.addMessage(
          'footnoteContent',
          _buildContent('notes.xhtml#fn1'),
        );

        expect(await result, _note);
      },
    );

    test(
      '[行為3] throws FootnoteLoadException when the renderer says it could not load that href',
      () async {
        final Future<FootnoteEntity> result = repository.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource.addMessage('footnoteContentFailed', <String, dynamic>{
          'href': 'notes.xhtml#fn1',
        });

        await expectLater(result, throwsA(isA<FootnoteLoadException>()));
      },
    );

    test('[行為6] the failure of another href is ignored', () async {
      final Future<FootnoteEntity> result = repository.getFootnote(
        'notes.xhtml#fn1',
      );

      dataSource.addMessage('footnoteContentFailed', <String, dynamic>{
        'href': 'notes.xhtml#fn2',
      });
      dataSource.addMessage(
        'footnoteContent',
        _buildContent('notes.xhtml#fn1'),
      );

      expect(await result, _note);
    });

    test(
      '[行為4修訂5] the first terminal message wins: a failure then a content is the failure',
      () async {
        final Future<FootnoteEntity> result = repository.getFootnote(
          'notes.xhtml#fn1',
        );
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<FootnoteLoadException>()),
        );

        dataSource.addMessage('footnoteContentFailed', <String, dynamic>{
          'href': 'notes.xhtml#fn1',
        });
        dataSource.addMessage(
          'footnoteContent',
          _buildContent('notes.xhtml#fn1'),
        );

        await expectation;
      },
    );

    test(
      '[行為4修訂5] the first terminal message wins: a content then a failure is the content',
      () async {
        final Future<FootnoteEntity> result = repository.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource.addMessage(
          'footnoteContent',
          _buildContent('notes.xhtml#fn1'),
        );
        dataSource.addMessage('footnoteContentFailed', <String, dynamic>{
          'href': 'notes.xhtml#fn1',
        });

        expect(await result, _note);
      },
    );

    test('[行為5] stops listening after an answer', () async {
      final Future<FootnoteEntity> result = repository.getFootnote(
        'notes.xhtml#fn1',
      );
      expect(dataSource.listenerCount, isPositive);

      dataSource.addMessage(
        'footnoteContent',
        _buildContent('notes.xhtml#fn1'),
      );
      await result;

      expect(dataSource.listenerCount, isZero);
    });

    test('[行為3] stops listening after a failure too', () async {
      final Future<FootnoteEntity> result = repository.getFootnote(
        'notes.xhtml#fn1',
      );
      final Future<void> expectation = expectLater(
        result,
        throwsA(isA<FootnoteLoadException>()),
      );

      dataSource.addMessage('footnoteContentFailed', <String, dynamic>{
        'href': 'notes.xhtml#fn1',
      });
      await expectation;

      expect(dataSource.listenerCount, isZero);
    });

    test(
      '[行為4] no reply for 60 seconds is a FootnoteLoadException (not BridgeNoReplyException), and listening stops',
      () async {
        late Future<FootnoteEntity> result;
        bool listeningAt59 = false;
        final MockBridgeWebViewDataSource zoned = MockBridgeWebViewDataSource();

        fakeAsync((FakeAsync async) {
          result = FootnoteRepositoryImpl(zoned).getFootnote('notes.xhtml#fn1');
          result.ignore();

          async
            ..elapse(const Duration(seconds: 59))
            ..flushMicrotasks();
          listeningAt59 = zoned.listenerCount > 0;

          async
            ..elapse(const Duration(seconds: 1))
            ..flushMicrotasks();
        });

        expect(listeningAt59, isTrue);
        await expectLater(
          result,
          throwsA(
            allOf(
              isA<FootnoteLoadException>(),
              isNot(isA<BridgeNoReplyException>()),
            ),
          ),
        );
        // The second listener is cancelled after awaiting the first cancel,
        // which resumes on the real event loop, not the fake clock; so they are
        // counted once the give-up has settled.
        expect(zoned.listenerCount, isZero);
      },
    );

    test('fails at once when the reader closes, and listening stops', () async {
      final Future<void> expectation = expectLater(
        repository
            .getFootnote('notes.xhtml#fn1')
            .timeout(const Duration(seconds: 1)),
        throwsA(isA<FootnoteLoadException>()),
      );

      unawaited(dataSource.closeReader());
      await expectation;

      expect(dataSource.listenerCount, isZero);
    });

    test('a reply that came before the close still wins', () async {
      final Future<FootnoteEntity> result = repository.getFootnote(
        'notes.xhtml#fn1',
      );

      dataSource.addMessage(
        'footnoteContent',
        _buildContent('notes.xhtml#fn1'),
      );
      unawaited(dataSource.closeReader());

      expect(await result, _note);
    });

    test('[行為2] `footnoteContent` maps runs, href and isTargetOnPage, both '
        'answers', () async {
      for (final bool isTargetOnPage in <bool>[false, true]) {
        final Future<FootnoteEntity> result = repository.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource.addMessage('footnoteContent', <String, dynamic>{
          'runs': <Map<String, dynamic>>[
            <String, dynamic>{'text': '漢字', 'reading': 'かんじ'},
            <String, dynamic>{'text': 'body', 'reading': null},
          ],
          'href': 'notes.xhtml#fn1',
          'isTargetOnPage': isTargetOnPage,
        });

        expect(
          await result,
          FootnoteEntity(
            runs: const <RubyRunEntity>[
              RubyRunEntity(text: '漢字', reading: 'かんじ'),
              RubyRunEntity(text: 'body', reading: ''),
            ],
            href: 'notes.xhtml#fn1',
            isTargetOnPage: isTargetOnPage,
          ),
        );
      }
    });

    test(
      '[行為2] [行為3] a tap on the link is no answer: it keeps waiting',
      () async {
        final Future<FootnoteEntity> result = repository.getFootnote(
          'notes.xhtml#fn1',
        );

        dataSource
          ..addMessage('footnoteClick', <String, dynamic>{
            'href': 'notes.xhtml#fn1',
          })
          ..addMessage('footnoteContent', _buildContent('notes.xhtml#fn1'));

        expect(await result, _note);
      },
    );

    test('[行為9] a malformed `footnoteContent` (no isTargetOnPage) is '
        'skipped, and answers nothing', () async {
      final List<Object> errors = <Object>[];
      late Future<FootnoteEntity> result;
      runZonedGuarded(
        () => result = repository.getFootnote('h'),
        (Object error, StackTrace _) => errors.add(error),
      );

      dataSource.addMessage('footnoteContent', <String, dynamic>{
        'runs': <Map<String, dynamic>>[],
        'href': 'h',
      });
      await pumpEventQueue();
      expect(errors, isEmpty);

      dataSource.addMessage('footnoteContent', _buildContent('h'));
      expect((await result).href, 'h');
    });
  });

  group('onFootnoteClick', () {
    test(
      '[行為1] `footnoteClick` carries only the href, on its own stream',
      () async {
        final Future<String> click = repository.onFootnoteClick.first;

        dataSource.addMessage('footnoteClick', <String, dynamic>{
          'href': 'notes.xhtml#fn1',
        });

        expect(await click, 'notes.xhtml#fn1');
      },
    );

    test('[行為2] [行為3] the content and its failure are no tap', () async {
      final List<String> clicks = <String>[];
      repository.onFootnoteClick.listen(clicks.add);

      dataSource
        ..addMessage('footnoteContent', _buildContent('a'))
        ..addMessage('footnoteContentFailed', <String, dynamic>{'href': 'a'})
        ..addMessage('footnoteClick', <String, dynamic>{'href': 'b'});
      await pumpEventQueue();

      expect(clicks, <String>['b']);
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onFootnoteClick,
      ];
      final Future<void> ended = Future.wait(<Future<void>>[
        for (final Stream<Object?> stream in streams)
          expectLater(stream, emitsDone),
      ]);

      await dataSource.closeReader();

      await ended;
    });
  });
}
