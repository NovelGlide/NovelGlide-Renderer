import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/repositories/read_aloud_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_section_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/exceptions/read_aloud_section_text_exception.dart';

import '../../../../../helpers/reader_fixtures.dart';
import '../../../../../helpers/reader_mocks.dart';

const Map<String, dynamic> _sentence = <String, dynamic>{
  'text': '第一章',
  'startCfi': 'epubcfi(/6/2!/4/2/1:0)',
  'endCfi': 'epubcfi(/6/2!/4/2/1:3)',
  'readings': <Map<String, dynamic>>[],
};

/// The renderer's reply to [requestId] holding [sentences], read from the
/// section's start.
Map<String, dynamic> _buildReply(
  String requestId,
  List<Map<String, dynamic>> sentences,
) => <String, dynamic>{
  'requestId': requestId,
  'sentences': sentences,
  'readFromOffset': 0,
  'isSectionStart': true,
  'isSectionEnd': sentences.isEmpty,
};

/// The `readAloudSentences` questions sent so far, in order.
List<Map<String, dynamic>> _readSentenceQuestions(
  MockBridgeWebViewDataSource source,
) => <Map<String, dynamic>>[
  for (final BridgeMessageDto message in verify(
    () => source.send(captureAny()),
  ).captured.cast<BridgeMessageDto>())
    if (message.route == 'readAloudSentences')
      message.data as Map<String, dynamic>,
];

/// The renderer's `readAloudSpine` reply for a book of only linear
/// sections, [hrefs] in order.
Map<String, dynamic> _buildLinearSpine(List<String> hrefs) => <String, dynamic>{
  'sections': <Map<String, dynamic>>[
    for (final String href in hrefs)
      <String, dynamic>{'href': href, 'isLinear': true},
  ],
};

/// What the repository listens to all the time: the chapter titles.
const int _idleListenerCount = 1;

const List<String> _coverAndCh1 = <String>['OPS/cover.xhtml', 'OPS/ch1.xhtml'];
const List<String> _aAndB = <String>['OPS/a.xhtml', 'OPS/b.xhtml'];

/// A renderer whose book is [spine], answering each section's sentences
/// from [sentences], a section missing from it being one it cannot read.
/// Returns the sections whose sentences were asked for, in order.
List<String> _answerAsRenderer(
  MockBridgeWebViewDataSource source,
  Map<String, dynamic> spine,
  Map<String, List<Map<String, dynamic>>> sentences,
) {
  final List<String> asked = <String>[];
  when(() => source.send(any())).thenAnswer((Invocation call) {
    final BridgeMessageDto message =
        call.positionalArguments.first as BridgeMessageDto;
    if (message.route == 'readAloudSpine') {
      source.addMessage('readAloudSpine', spine);
      return;
    }
    if (message.route != 'readAloudSentences') {
      return;
    }
    final Map<String, dynamic> data = message.data as Map<String, dynamic>;
    final String href = data['sectionHref'] as String;
    final String requestId = data['requestId'] as String;
    asked.add(href);
    final List<Map<String, dynamic>>? found = sentences[href];
    if (found == null) {
      source.addMessage('readAloudSentencesFailed', <String, dynamic>{
        'requestId': requestId,
      });
    } else {
      source.addMessage('readAloudSentences', _buildReply(requestId, found));
    }
  });
  return asked;
}

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ReadAloudRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const BridgeMessageDto(route: 'test'));
  });

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = ReadAloudRepositoryImpl(dataSource);
  });

  group('getFirstReadableSection (one section)', () {
    test('[C1] asks the renderer for one sentence from the section start, '
        'and nothing else', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpine(<String>['OPS/ch1.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      await repository.getFirstReadableSection(<String>['OPS/ch1.xhtml']);

      final Map<String, dynamic> asked = _readSentenceQuestions(
        dataSource,
      ).single;
      expect(asked, <String, dynamic>{
        'requestId': asked['requestId'],
        'sectionHref': 'OPS/ch1.xhtml',
        'cfi': null,
        'count': 1,
        'withReadings': false,
      });
    });

    test('[C1] a section with a sentence has text', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpine(<String>['OPS/ch1.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      expect(
        await repository.getFirstReadableSection(<String>['OPS/ch1.xhtml']),
        'OPS/ch1.xhtml',
      );
    });

    test('[C1] a section the renderer finds no sentence in has no '
        'text', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpine(<String>['OPS/cover.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/cover.xhtml': const <Map<String, dynamic>>[],
        },
      );

      expect(
        await repository.getFirstReadableSection(<String>['OPS/cover.xhtml']),
        isNull,
      );
    });

    // 〈朗讀〉二．1: a section the renderer cannot lay out has text no voice
    // can get, so it is never one without.
    test('[C1] a section the renderer cannot lay out is not taken for one with '
        'no text: the call throws', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpine(<String>['OPS/refused.xhtml']),
        const <String, List<Map<String, dynamic>>>{},
      );

      await expectLater(
        repository.getFirstReadableSection(<String>['OPS/refused.xhtml']),
        throwsA(isA<ReadAloudSectionTextException>()),
      );
    });

    test('[C1] a renderer that does not answer within 60 seconds is not '
        'taken for a section with no text: the call throws', () async {
      late Future<String?> result;
      bool listeningAt59 = false;
      final MockBridgeWebViewDataSource zonedSource =
          MockBridgeWebViewDataSource();

      fakeAsync((FakeAsync async) {
        // Built inside the fake zone, so the timer runs on its clock.
        result = ReadAloudRepositoryImpl(
          zonedSource,
        ).getFirstReadableSection(<String>['a.xhtml']);

        async
          ..elapse(const Duration(seconds: 59))
          ..flushMicrotasks();
        listeningAt59 = zonedSource.listenerCount > _idleListenerCount;

        async
          ..elapse(const Duration(seconds: 1))
          ..flushMicrotasks();
      });

      expect(listeningAt59, isTrue);
      await expectLater(result, throwsA(isA<BridgeNoReplyException>()));
      // The second listener is cancelled after awaiting the first cancel,
      // which resumes on the real event loop, not the fake clock; so they are
      // counted once the give-up has settled.
      expect(zonedSource.listenerCount, _idleListenerCount);
    });

    test('[C1] the reader closing before the renderer answers is not taken '
        'for a section with no text: the call throws', () async {
      final Future<String?> result = repository.getFirstReadableSection(
        <String>['a.xhtml'],
      );
      final Future<void> expectation = expectLater(
        result,
        throwsA(isA<BridgeNoReplyException>()),
      );

      await dataSource.closeReader();

      await expectation;
    });
  });

  group('getSpine', () {
    test('asks the renderer and answers its reading order', () async {
      final Future<ReadAloudSpineEntity> result = repository.getSpine();
      dataSource.addMessage(
        'readAloudSpine',
        _buildLinearSpine(<String>['OPS/a.xhtml', 'OPS/b.xhtml']),
      );

      expect(
        await result,
        buildLinearReadAloudSpine(<String>['OPS/a.xhtml', 'OPS/b.xhtml']),
      );
      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'readAloudSpine')),
      ).called(1);
      expect(dataSource.listenerCount, _idleListenerCount);
    });

    test('answers a non-linear section where the spine has it, marked '
        'so', () async {
      final Future<ReadAloudSpineEntity> result = repository.getSpine();
      dataSource.addMessage('readAloudSpine', const <String, dynamic>{
        'sections': <Map<String, dynamic>>[
          <String, dynamic>{'href': 'OPS/ch1.xhtml', 'isLinear': true},
          <String, dynamic>{'href': 'OPS/notes.xhtml', 'isLinear': false},
          <String, dynamic>{'href': 'OPS/ch2.xhtml', 'isLinear': true},
        ],
      });

      expect(
        await result,
        const ReadAloudSpineEntity(
          sections: <ReadAloudSpineSectionEntity>[
            ReadAloudSpineSectionEntity(href: 'OPS/ch1.xhtml', isLinear: true),
            ReadAloudSpineSectionEntity(
              href: 'OPS/notes.xhtml',
              isLinear: false,
            ),
            ReadAloudSpineSectionEntity(href: 'OPS/ch2.xhtml', isLinear: true),
          ],
        ),
      );
    });

    test('gives up with BridgeNoReplyException after 10 seconds', () async {
      late Future<ReadAloudSpineEntity> result;
      bool listeningAt9 = false;
      bool listeningAt10 = true;

      fakeAsync((FakeAsync async) {
        // Built inside the fake zone, so the timer runs on its clock.
        final MockBridgeWebViewDataSource zonedSource =
            MockBridgeWebViewDataSource();
        result = ReadAloudRepositoryImpl(zonedSource).getSpine();

        async
          ..elapse(const Duration(seconds: 9))
          ..flushMicrotasks();
        listeningAt9 = zonedSource.listenerCount > _idleListenerCount;

        async
          ..elapse(const Duration(seconds: 1))
          ..flushMicrotasks();
        listeningAt10 = zonedSource.listenerCount > _idleListenerCount;
      });

      expect(listeningAt9, isTrue);
      expect(listeningAt10, isFalse);
      await expectLater(result, throwsA(isA<BridgeNoReplyException>()));
    });

    test('[2.1] is asked of the renderer once per session, also by callers '
        'asking at the same time', () async {
      final Future<ReadAloudSpineEntity> first = repository.getSpine();
      final Future<ReadAloudSpineEntity> second = repository.getSpine();
      dataSource.addMessage(
        'readAloudSpine',
        _buildLinearSpine(<String>['OPS/a.xhtml']),
      );
      await first;
      await second;

      expect(
        await repository.getSpine(),
        buildLinearReadAloudSpine(<String>['OPS/a.xhtml']),
      );
      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'readAloudSpine')),
      ).called(1);
    });

    test('[4.1] a question the renderer did not answer is asked again at the '
        'next call, and its answer then kept', () async {
      late Future<ReadAloudSpineEntity> failed;
      late MockBridgeWebViewDataSource zonedSource;
      late ReadAloudRepositoryImpl zoned;

      fakeAsync((FakeAsync async) {
        zonedSource = MockBridgeWebViewDataSource();
        zoned = ReadAloudRepositoryImpl(zonedSource);
        failed = zoned.getSpine();
        async.elapse(const Duration(seconds: 10));
      });
      await expectLater(failed, throwsA(isA<BridgeNoReplyException>()));

      final Future<ReadAloudSpineEntity> answered = zoned.getSpine();
      zonedSource.addMessage(
        'readAloudSpine',
        _buildLinearSpine(<String>['OPS/a.xhtml']),
      );

      expect(
        await answered,
        buildLinearReadAloudSpine(<String>['OPS/a.xhtml']),
      );
      expect(
        await zoned.getSpine(),
        buildLinearReadAloudSpine(<String>['OPS/a.xhtml']),
      );
      verify(
        () => zonedSource.send(const BridgeMessageDto(route: 'readAloudSpine')),
      ).called(2);
    });

    test('fails at once when the reader closes, and the failure is not kept: a '
        'later call asks again', () async {
      final Future<void> expectation = expectLater(
        repository.getSpine().timeout(const Duration(seconds: 1)),
        throwsA(isA<BridgeNoReplyException>()),
      );
      unawaited(dataSource.closeReader());
      await expectation;

      await expectLater(
        repository.getSpine().timeout(const Duration(seconds: 1)),
        throwsA(isA<BridgeNoReplyException>()),
      );
      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'readAloudSpine')),
      ).called(2);
    });

    test('[spine] a payload that is not an object is no answer: it keeps '
        'waiting', () async {
      final Future<ReadAloudSpineEntity> result = repository.getSpine();

      dataSource
        ..addMessage('readAloudSpine', 'OPS/a.xhtml')
        ..addMessage(
          'readAloudSpine',
          _buildLinearSpine(<String>['OPS/b.xhtml']),
        );

      expect(await result, buildLinearReadAloudSpine(<String>['OPS/b.xhtml']));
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
        _buildLinearSpine(<String>[
          'OPS/cover.xhtml',
          'OPS/refused.xhtml',
          'OPS/ch1.xhtml',
        ]),
        <String, List<Map<String, dynamic>>>{
          'OPS/cover.xhtml': const <Map<String, dynamic>>[],
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      await expectLater(
        repository.getFirstReadableSection(<String>[
          'OPS/cover.xhtml',
          'OPS/refused.xhtml',
          'OPS/ch1.xhtml',
        ]),
        throwsA(isA<ReadAloudSectionTextException>()),
      );
      expect(asked, <String>['OPS/cover.xhtml', 'OPS/refused.xhtml']);
    });

    test('takes the sections in the order given, a non-linear one included: '
        'the reading order is the caller\'s', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        const <String, dynamic>{
          'sections': <Map<String, dynamic>>[
            <String, dynamic>{'href': 'OPS/notes.xhtml', 'isLinear': false},
            <String, dynamic>{'href': 'OPS/ch1.xhtml', 'isLinear': true},
          ],
        },
        <String, List<Map<String, dynamic>>>{
          'OPS/notes.xhtml': const <Map<String, dynamic>>[_sentence],
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      expect(
        await repository.getFirstReadableSection(<String>[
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
        _buildLinearSpine(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/cover.xhtml': const <Map<String, dynamic>>[],
          'OPS/notes.xhtml': const <Map<String, dynamic>>[],
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      await repository.getFirstReadableSection(<String>[
        'OPS/cover.xhtml',
        'OPS/ch1.xhtml',
      ]);
      expect(
        await repository.getFirstReadableSection(<String>[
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
        _buildLinearSpine(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/cover.xhtml': const <Map<String, dynamic>>[],
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      await repository.getFirstReadableSection(<String>[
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
          'withReadings': false,
        },
        <String, dynamic>{
          'requestId': asked[1]['requestId'],
          'sectionHref': 'OPS/ch1.xhtml',
          'cfi': null,
          'count': 1,
          'withReadings': false,
        },
      ]);
    });

    test('[1.1] stops at the first section with text, reading none after '
        'it', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpine(<String>['OPS/ch1.xhtml', 'OPS/ch2.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
          'OPS/ch2.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      expect(
        await repository.getFirstReadableSection(<String>[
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
        _buildLinearSpine(<String>['OPS/a.xhtml', 'OPS/b.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/a.xhtml': const <Map<String, dynamic>>[],
          'OPS/b.xhtml': const <Map<String, dynamic>>[],
        },
      );

      expect(await repository.getFirstReadableSection(_aAndB), isNull);
    });

    test('[1.1] a section the renderer cannot lay out is not kept as '
        'answered: the next call asks it again', () async {
      _answerAsRenderer(
        dataSource,
        _buildLinearSpine(_aAndB),
        <String, List<Map<String, dynamic>>>{
          'OPS/b.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );
      await expectLater(
        repository.getFirstReadableSection(_aAndB),
        throwsA(isA<ReadAloudSectionTextException>()),
      );

      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpine(_aAndB),
        <String, List<Map<String, dynamic>>>{
          'OPS/a.xhtml': const <Map<String, dynamic>>[_sentence],
          'OPS/b.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      expect(await repository.getFirstReadableSection(_aAndB), 'OPS/a.xhtml');
      expect(asked, <String>['OPS/a.xhtml']);
    });

    test('[1.1] is asked of the renderer once per session, also by callers '
        'asking at the same time', () async {
      final List<String> asked = _answerAsRenderer(
        dataSource,
        _buildLinearSpine(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/cover.xhtml': const <Map<String, dynamic>>[],
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
        },
      );

      final Future<String?> first = repository.getFirstReadableSection(
        _coverAndCh1,
      );
      final Future<String?> second = repository.getFirstReadableSection(
        _coverAndCh1,
      );
      expect(await first, 'OPS/ch1.xhtml');
      expect(await second, 'OPS/ch1.xhtml');
      expect(
        await repository.getFirstReadableSection(_coverAndCh1),
        'OPS/ch1.xhtml',
      );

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
      late MockBridgeWebViewDataSource zonedSource;
      late ReadAloudRepositoryImpl zoned;

      Future<void> drainQueues() async {
        for (int round = 0; round < 10; round++) {
          clock.flushMicrotasks();
          await pumpEventQueue();
        }
      }

      clock.run((FakeAsync async) {
        zonedSource = MockBridgeWebViewDataSource();
        zoned = ReadAloudRepositoryImpl(zonedSource);
        // The spine comes back; the sentence question for each section
        // never does.
        when(() => zonedSource.send(any())).thenAnswer((Invocation call) {
          final BridgeMessageDto message =
              call.positionalArguments.first as BridgeMessageDto;
          if (message.route == 'readAloudSpine') {
            zonedSource.addMessage(
              'readAloudSpine',
              _buildLinearSpine(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
            );
          }
        });
        failed = zoned.getFirstReadableSection(_coverAndCh1);
      });
      final Future<void> failure = expectLater(
        failed,
        throwsA(isA<BridgeNoReplyException>()),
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
        _buildLinearSpine(<String>['OPS/cover.xhtml', 'OPS/ch1.xhtml']),
        <String, List<Map<String, dynamic>>>{
          'OPS/cover.xhtml': const <Map<String, dynamic>>[],
          'OPS/ch1.xhtml': const <Map<String, dynamic>>[_sentence],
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
      await repository.followCfiIfOffScreen('epubcfi(/6/2!/4/2/1:0)');

      verify(
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'narrationFollowCfi',
            data: <String, dynamic>{'cfi': 'epubcfi(/6/2!/4/2/1:0)'},
          ),
        ),
      ).called(1);
    });
  });
}
