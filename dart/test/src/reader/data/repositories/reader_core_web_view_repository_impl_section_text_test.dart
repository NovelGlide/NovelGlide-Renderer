import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_section_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_core_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_section_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_section_text_exception.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../../../helpers/reader_fixtures.dart';
import '../../../../helpers/reader_mocks.dart';

class _MockWebViewController extends Mock implements WebViewController {}

/// The shared mock hand-wires the sentence replies; the reading order this
/// suite drives is supplied here with a real broadcast controller.
class _BridgeDataSource extends MockReaderWebViewDataSource {
  StreamController<ReaderSpineDto> spine =
      StreamController<ReaderSpineDto>.broadcast();

  @override
  Stream<ReaderSpineDto> get onReadAloudSpine => spine.stream;
}

const ReaderReadAloudSentenceDto _sentence = ReaderReadAloudSentenceDto(
  text: '第一章',
  startCfi: 'epubcfi(/6/2!/4/2/1:0)',
  endCfi: 'epubcfi(/6/2!/4/2/1:3)',
);

/// The renderer's reply to [requestId] holding [sentences], read from the
/// section's start.
ReaderReadAloudSentencesDto _buildReply(
  String requestId,
  List<ReaderReadAloudSentenceDto> sentences,
) => ReaderReadAloudSentencesDto(
  requestId: requestId,
  sentences: sentences,
  readFromOffset: 0,
  isSectionStart: true,
  isSectionEnd: sentences.isEmpty,
);

/// The `readAloudSentences` questions sent so far, in order.
List<Map<String, dynamic>> _readSentenceQuestions(_BridgeDataSource source) =>
    <Map<String, dynamic>>[
      for (final ReaderWebMessageDto message in verify(
        () => source.send(captureAny()),
      ).captured.cast<ReaderWebMessageDto>())
        if (message.route == 'readAloudSentences')
          message.data as Map<String, dynamic>,
    ];

/// The renderer's `readAloudSpine` reply for a book of only linear
/// sections, [hrefs] in order.
ReaderSpineDto _buildLinearSpineDto(List<String> hrefs) => ReaderSpineDto(
  sections: <ReaderSpineSectionDto>[
    for (final String href in hrefs)
      ReaderSpineSectionDto(href: href, isLinear: true),
  ],
);

const List<String> _coverAndCh1 = <String>['OPS/cover.xhtml', 'OPS/ch1.xhtml'];
const List<String> _aAndB = <String>['OPS/a.xhtml', 'OPS/b.xhtml'];

/// A renderer whose book is [spine], answering each section's sentences
/// from [sentences], a section missing from it being one it cannot read.
/// Returns the sections whose sentences were asked for, in order.
List<String> _answerAsRenderer(
  _BridgeDataSource source,
  ReaderSpineDto spine,
  Map<String, List<ReaderReadAloudSentenceDto>> sentences,
) {
  final List<String> asked = <String>[];
  when(() => source.send(any())).thenAnswer((Invocation call) {
    final ReaderWebMessageDto message =
        call.positionalArguments.first as ReaderWebMessageDto;
    if (message.route == 'readAloudSpine') {
      source.spine.add(spine);
      return;
    }
    if (message.route != 'readAloudSentences') {
      return;
    }
    final Map<String, dynamic> data = message.data as Map<String, dynamic>;
    final String href = data['sectionHref'] as String;
    final String requestId = data['requestId'] as String;
    asked.add(href);
    final List<ReaderReadAloudSentenceDto>? found = sentences[href];
    if (found == null) {
      source.onReadAloudSentencesFailedController.add(
        ReaderReadAloudSentencesFailedDto(requestId: requestId),
      );
    } else {
      source.onReadAloudSentencesController.add(_buildReply(requestId, found));
    }
  });
  return asked;
}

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

  group('getFirstReadableSection (one section)', () {
    test('[C1] asks the renderer for one sentence from the section start, '
        'and nothing else', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/ch1.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      await repo.getFirstReadableSection(<String>['OPS/ch1.xhtml']);

      final Map<String, dynamic> asked = _readSentenceQuestions(
        dataSource,
      ).single;
      expect(asked, <String, dynamic>{
        'requestId': asked['requestId'],
        'sectionHref': 'OPS/ch1.xhtml',
        'cfi': null,
        'count': 1,
      });
    });

    test('[C1] a section with a sentence has text', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/ch1.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      expect(
        await repo.getFirstReadableSection(<String>['OPS/ch1.xhtml']),
        'OPS/ch1.xhtml',
      );
    });

    test('[C1] a section the renderer finds no sentence in has no '
        'text', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/cover.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/cover.xhtml': const <ReaderReadAloudSentenceDto>[],
        },
      );

      expect(
        await repo.getFirstReadableSection(<String>['OPS/cover.xhtml']),
        isNull,
      );
    });

    // 〈朗讀〉二．1: a section the renderer cannot lay out has text no voice
    // can get, so it is never one without.
    test('[C1] a section the renderer cannot lay out is not taken for one with '
        'no text: the call throws', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/refused.xhtml']),
        const <String, List<ReaderReadAloudSentenceDto>>{},
      );

      await expectLater(
        repo.getFirstReadableSection(<String>['OPS/refused.xhtml']),
        throwsA(isA<ReaderSectionTextException>()),
      );
    });

    test('[C1] a renderer that does not answer within 60 seconds is not '
        'taken for a section with no text: the call throws', () async {
      late Future<String?> result;
      bool listeningAt59 = false;
      bool listeningAt60 = true;
      final _BridgeDataSource zonedSource = _BridgeDataSource();

      fakeAsync((FakeAsync async) {
        // Built inside the fake zone, so the timer runs on its clock.
        result = ReaderCoreWebViewRepositoryImpl(
          _MockWebViewController(),
          zonedSource,
          MockReaderServerRepository(),
        ).getFirstReadableSection(<String>['a.xhtml']);

        async
          ..elapse(const Duration(seconds: 59))
          ..flushMicrotasks();
        listeningAt59 = zonedSource.onReadAloudSentencesController.hasListener;

        async
          ..elapse(const Duration(seconds: 1))
          ..flushMicrotasks();
        listeningAt60 = zonedSource.onReadAloudSentencesController.hasListener;
      });

      expect(listeningAt59, isTrue);
      expect(listeningAt60, isFalse);
      await expectLater(result, throwsA(isA<ReaderBridgeNoReplyException>()));
    });

    test('[C1] the reader closing before the renderer answers is not taken '
        'for a section with no text: the call throws', () async {
      final Future<String?> result = repo.getFirstReadableSection(<String>[
        'a.xhtml',
      ]);
      final Future<void> expectation = expectLater(
        result,
        throwsA(isA<ReaderBridgeNoReplyException>()),
      );

      await dataSource.onReadAloudSentencesController.close();
      await dataSource.onReadAloudSentencesFailedController.close();

      await expectation;
    });
  });

  group('getSpine', () {
    test('asks the renderer and answers its reading order', () async {
      final Future<ReaderSpineEntity> result = repo.getSpine();
      dataSource.spine.add(
        _buildLinearSpineDto(<String>['OPS/a.xhtml', 'OPS/b.xhtml']),
      );

      expect(
        await result,
        buildLinearReaderSpine(<String>['OPS/a.xhtml', 'OPS/b.xhtml']),
      );
      verify(
        () =>
            dataSource.send(const ReaderWebMessageDto(route: 'readAloudSpine')),
      ).called(1);
      expect(dataSource.spine.hasListener, isFalse);
    });

    test('answers a non-linear section where the spine has it, marked '
        'so', () async {
      final Future<ReaderSpineEntity> result = repo.getSpine();
      dataSource.spine.add(
        const ReaderSpineDto(
          sections: <ReaderSpineSectionDto>[
            ReaderSpineSectionDto(href: 'OPS/ch1.xhtml', isLinear: true),
            ReaderSpineSectionDto(href: 'OPS/notes.xhtml', isLinear: false),
            ReaderSpineSectionDto(href: 'OPS/ch2.xhtml', isLinear: true),
          ],
        ),
      );

      expect(
        await result,
        const ReaderSpineEntity(
          sections: <ReaderSpineSectionEntity>[
            ReaderSpineSectionEntity(href: 'OPS/ch1.xhtml', isLinear: true),
            ReaderSpineSectionEntity(href: 'OPS/notes.xhtml', isLinear: false),
            ReaderSpineSectionEntity(href: 'OPS/ch2.xhtml', isLinear: true),
          ],
        ),
      );
    });

    test(
      'gives up with ReaderBridgeNoReplyException after 10 seconds',
      () async {
        late Future<ReaderSpineEntity> result;
        bool listeningAt9 = false;
        bool listeningAt10 = true;

        fakeAsync((FakeAsync async) {
          // Built inside the fake zone, so the timer runs on its clock.
          final _BridgeDataSource zonedSource = _BridgeDataSource();
          result = ReaderCoreWebViewRepositoryImpl(
            _MockWebViewController(),
            zonedSource,
            MockReaderServerRepository(),
          ).getSpine();

          async
            ..elapse(const Duration(seconds: 9))
            ..flushMicrotasks();
          listeningAt9 = zonedSource.spine.hasListener;

          async
            ..elapse(const Duration(seconds: 1))
            ..flushMicrotasks();
          listeningAt10 = zonedSource.spine.hasListener;
        });

        expect(listeningAt9, isTrue);
        expect(listeningAt10, isFalse);
        await expectLater(result, throwsA(isA<ReaderBridgeNoReplyException>()));
      },
    );

    test('[2.1] is asked of the renderer once per session, also by callers '
        'asking at the same time', () async {
      final Future<ReaderSpineEntity> first = repo.getSpine();
      final Future<ReaderSpineEntity> second = repo.getSpine();
      dataSource.spine.add(_buildLinearSpineDto(<String>['OPS/a.xhtml']));
      await first;
      await second;

      expect(
        await repo.getSpine(),
        buildLinearReaderSpine(<String>['OPS/a.xhtml']),
      );
      verify(
        () =>
            dataSource.send(const ReaderWebMessageDto(route: 'readAloudSpine')),
      ).called(1);
    });

    test('[4.1] a question the renderer did not answer is asked again at the '
        'next call, and its answer then kept', () async {
      late Future<ReaderSpineEntity> failed;
      late _BridgeDataSource zonedSource;
      late ReaderCoreWebViewRepositoryImpl zoned;

      fakeAsync((FakeAsync async) {
        zonedSource = _BridgeDataSource();
        zoned = ReaderCoreWebViewRepositoryImpl(
          _MockWebViewController(),
          zonedSource,
          MockReaderServerRepository(),
        );
        failed = zoned.getSpine();
        async.elapse(const Duration(seconds: 10));
      });
      await expectLater(failed, throwsA(isA<ReaderBridgeNoReplyException>()));

      final Future<ReaderSpineEntity> answered = zoned.getSpine();
      zonedSource.spine.add(_buildLinearSpineDto(<String>['OPS/a.xhtml']));

      expect(await answered, buildLinearReaderSpine(<String>['OPS/a.xhtml']));
      expect(
        await zoned.getSpine(),
        buildLinearReaderSpine(<String>['OPS/a.xhtml']),
      );
      verify(
        () => zonedSource.send(
          const ReaderWebMessageDto(route: 'readAloudSpine'),
        ),
      ).called(2);
    });

    test('fails at once when the reader closes the reply stream, and a later '
        'call asks again', () async {
      final Future<void> expectation = expectLater(
        repo.getSpine().timeout(const Duration(seconds: 1)),
        throwsA(isA<ReaderBridgeNoReplyException>()),
      );
      unawaited(dataSource.spine.close());
      await expectation;

      dataSource.spine = StreamController<ReaderSpineDto>.broadcast();
      final Future<ReaderSpineEntity> again = repo.getSpine();
      dataSource.spine.add(_buildLinearSpineDto(<String>['OPS/a.xhtml']));

      expect(await again, buildLinearReaderSpine(<String>['OPS/a.xhtml']));
      verify(
        () =>
            dataSource.send(const ReaderWebMessageDto(route: 'readAloudSpine')),
      ).called(2);
    });
  });

  group('getFirstReadableSection', () {
    // 〈合成語音〉四．5: a section the renderer cannot lay out has text, so it
    // is never a cover before the first section with text.
    test('[1.1] passes over a cover with no text, and stops at a section the '
        'renderer cannot lay out: the call throws, asking no section after '
        'it', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>[
          'OPS/cover.xhtml',
          'OPS/refused.xhtml',
          'OPS/ch1.xhtml',
        ]),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/cover.xhtml': const <ReaderReadAloudSentenceDto>[],
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      await expectLater(
        repo.getFirstReadableSection(<String>[
          'OPS/cover.xhtml',
          'OPS/refused.xhtml',
          'OPS/ch1.xhtml',
        ]),
        throwsA(isA<ReaderSectionTextException>()),
      );
      expect(asked, <String>['OPS/cover.xhtml', 'OPS/refused.xhtml']);
    });

    test('takes the sections in the order given, a non-linear one included: '
        'the reading order is the caller\'s', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        const ReaderSpineDto(
          sections: <ReaderSpineSectionDto>[
            ReaderSpineSectionDto(href: 'OPS/notes.xhtml', isLinear: false),
            ReaderSpineSectionDto(href: 'OPS/ch1.xhtml', isLinear: true),
          ],
        ),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/notes.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      expect(
        await repo.getFirstReadableSection(<String>[
          'OPS/notes.xhtml',
          'OPS/ch1.xhtml',
        ]),
        'OPS/notes.xhtml',
      );
      expect(asked, <String>['OPS/notes.xhtml']);
    });

    test('asks each section once per session, across different '
        'lists', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/cover.xhtml': const <ReaderReadAloudSentenceDto>[],
          'OPS/notes.xhtml': const <ReaderReadAloudSentenceDto>[],
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      await repo.getFirstReadableSection(<String>[
        'OPS/cover.xhtml',
        'OPS/ch1.xhtml',
      ]);
      expect(
        await repo.getFirstReadableSection(<String>[
          'OPS/notes.xhtml',
          'OPS/ch1.xhtml',
        ]),
        'OPS/ch1.xhtml',
      );

      expect(asked, <String>[
        'OPS/cover.xhtml',
        'OPS/ch1.xhtml',
        'OPS/notes.xhtml',
      ]);
    });

    test('[C1] asks each section for one sentence from its start', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/cover.xhtml': const <ReaderReadAloudSentenceDto>[],
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      await repo.getFirstReadableSection(<String>[
        'OPS/cover.xhtml',
        'OPS/ch1.xhtml',
      ]);

      final List<Map<String, dynamic>> asked = _readSentenceQuestions(
        dataSource,
      );
      expect(asked, <Map<String, dynamic>>[
        <String, dynamic>{
          'requestId': asked[0]['requestId'],
          'sectionHref': 'OPS/cover.xhtml',
          'cfi': null,
          'count': 1,
        },
        <String, dynamic>{
          'requestId': asked[1]['requestId'],
          'sectionHref': 'OPS/ch1.xhtml',
          'cfi': null,
          'count': 1,
        },
      ]);
    });

    test('[1.1] stops at the first section with text, reading none after '
        'it', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/ch1.xhtml', 'OPS/ch2.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
          'OPS/ch2.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      expect(
        await repo.getFirstReadableSection(<String>[
          'OPS/ch1.xhtml',
          'OPS/ch2.xhtml',
        ]),
        'OPS/ch1.xhtml',
      );
      expect(asked, <String>['OPS/ch1.xhtml']);
    });

    test('[1.1] is null for a book with no section that has text', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/a.xhtml', 'OPS/b.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/a.xhtml': const <ReaderReadAloudSentenceDto>[],
          'OPS/b.xhtml': const <ReaderReadAloudSentenceDto>[],
        },
      );

      expect(await repo.getFirstReadableSection(_aAndB), isNull);
    });

    test('[1.1] a section the renderer cannot lay out is not kept as '
        'answered: the next call asks it again', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(_aAndB),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/b.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );
      await expectLater(
        repo.getFirstReadableSection(_aAndB),
        throwsA(isA<ReaderSectionTextException>()),
      );

      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(_aAndB),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/a.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
          'OPS/b.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      expect(await repo.getFirstReadableSection(_aAndB), 'OPS/a.xhtml');
      expect(asked, <String>['OPS/a.xhtml']);
    });

    test('[1.1] is asked of the renderer once per session, also by callers '
        'asking at the same time', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpineDto(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/cover.xhtml': const <ReaderReadAloudSentenceDto>[],
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );

      final Future<String?> first = repo.getFirstReadableSection(_coverAndCh1);
      final Future<String?> second = repo.getFirstReadableSection(_coverAndCh1);
      expect(await first, 'OPS/ch1.xhtml');
      expect(await second, 'OPS/ch1.xhtml');
      expect(await repo.getFirstReadableSection(_coverAndCh1), 'OPS/ch1.xhtml');

      expect(asked, <String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']);
    });

    test('[1.1] a section the renderer never answers about is not taken for '
        'one with no text: the call throws, and the next one asks '
        'again', () async {
      // One fake clock for the whole session, kept across awaits: the
      // repository resumes some of its waits on the real event queue and
      // others on the fake clock's, so each step drains both. Results are
      // listened to before a drain, which is what delivers them.
      final FakeAsync clock = FakeAsync();
      late Future<String?> failed;
      late _BridgeDataSource zonedSource;
      late ReaderCoreWebViewRepositoryImpl zoned;

      Future<void> drainQueues() async {
        for (int round = 0; round < 10; round++) {
          clock.flushMicrotasks();
          await pumpEventQueue();
        }
      }

      clock.run((FakeAsync async) {
        zonedSource = _BridgeDataSource();
        zoned = ReaderCoreWebViewRepositoryImpl(
          _MockWebViewController(),
          zonedSource,
          MockReaderServerRepository(),
        );
        // The spine comes back; the sentence question for each section
        // never does.
        when(() => zonedSource.send(any())).thenAnswer((Invocation call) {
          final ReaderWebMessageDto message =
              call.positionalArguments.first as ReaderWebMessageDto;
          if (message.route == 'readAloudSpine') {
            zonedSource.spine.add(
              _buildLinearSpineDto(<String>[
                'OPS/cover.xhtml',
                'OPS/ch1.xhtml',
              ]),
            );
          }
        });
        failed = zoned.getFirstReadableSection(_coverAndCh1);
      });
      final Future<void> failure = expectLater(
        failed,
        throwsA(isA<ReaderBridgeNoReplyException>()),
      );
      // Twice the wait, so a silent section taken for one with no text
      // would let the search pass on and end without an answer.
      for (int step = 0; step < 2; step++) {
        await drainQueues();
        clock.elapse(const Duration(seconds: 60));
      }
      await drainQueues();
      await failure;

      final List<String> asked = _answerAsRenderer(
        zonedSource,
        _buildLinearSpineDto(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<ReaderReadAloudSentenceDto>>{
          'OPS/cover.xhtml': const <ReaderReadAloudSentenceDto>[],
          'OPS/ch1.xhtml': const <ReaderReadAloudSentenceDto>[_sentence],
        },
      );
      late Future<String?> answered;
      clock.run((FakeAsync async) {
        answered = zoned.getFirstReadableSection(_coverAndCh1);
      });
      // Listened to before draining: the answer is delivered on the fake
      // clock's queue, which only a drain runs.
      final Future<void> answer = expectLater(
        answered,
        completion('OPS/ch1.xhtml'),
      );
      await drainQueues();
      await answer;

      expect(asked, <String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']);
    });
  });

  group('followCfiIfOffScreen', () {
    test('sends the position to the renderer', () async {
      await repo.followCfiIfOffScreen('epubcfi(/6/2!/4/2/1:0)');

      verify(
        () => dataSource.send(
          const ReaderWebMessageDto(
            route: 'narrationFollowCfi',
            data: <String, dynamic>{'cfi': 'epubcfi(/6/2!/4/2/1:0)'},
          ),
        ),
      ).called(1);
    });
  });
}
