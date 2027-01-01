// The four read-aloud section questions the repository asks the renderer
// (`readAloudSentences`, `readAloudSentenceBefore`, `readAloudElementRanges`,
// `readAloudOffsetInRange`) and how it matches their answers: by requestId,
// with the shared `readAloudSentencesFailed`, a 60-second give-up, and an end
// when the reader closes.
//
// A tag in a test name names the behaviour it pins:
// - [D1] getReadAloudSentences sends its request and returns the reply as
//   an entity; a null cfi asks from the section's first sentence.
// - [D2] getReadAloudSentenceBefore does the same; a null cfi asks for the
//   section's last sentence.
// - [D7] getElementRanges sends the ids and returns one entity or null per
//   id, in the order asked; no ids asks for and returns none.
// - [D8] getOffsetInRange sends the three positions and returns the offset.
// - [D3] each call takes a new requestId and only the replies under it; the
//   four questions draw from one count, so no two share a requestId.
// - [D4] readAloudSentencesFailed under its requestId throws
//   ReadAloudSectionTextException.
// - [D5] no reply within 60 seconds throws BridgeNoReplyException.
// - [D6] once answered, the call stops listening.
// - [D10] the reader closing, which ends its streams, ends a
//   pending call at once with BridgeNoReplyException.
//
// Techniques: contract (the literal payload sent), state-based verification
// on the reply streams' listeners, error guessing (replies and failures under
// another requestId, a late second message).

import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/repositories/read_aloud_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_element_range_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentences_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/exceptions/read_aloud_section_text_exception.dart';

import '../../../../../helpers/reader_mocks.dart';

const Map<String, dynamic> _askedJson = <String, dynamic>{
  'text': '他問。',
  'startCfi': 'epubcfi(/6/4!/4/2/1:0)',
  'endCfi': 'epubcfi(/6/4!/4/2/1:3)',
  'readings': <Map<String, dynamic>>[],
};
const Map<String, dynamic> _saidJson = <String, dynamic>{
  'text': '我說。',
  'startCfi': 'epubcfi(/6/4!/4/2/1:3)',
  'endCfi': 'epubcfi(/6/4!/4/2/1:6)',
  'readings': <Map<String, dynamic>>[],
};
const ReadAloudSentenceEntity _asked = ReadAloudSentenceEntity(
  text: '他問。',
  startCfi: 'epubcfi(/6/4!/4/2/1:0)',
  endCfi: 'epubcfi(/6/4!/4/2/1:3)',
);
const ReadAloudSentenceEntity _said = ReadAloudSentenceEntity(
  text: '我說。',
  startCfi: 'epubcfi(/6/4!/4/2/1:3)',
  endCfi: 'epubcfi(/6/4!/4/2/1:6)',
);

/// A reply holding the one sentence [_askedJson], under [requestId].
Map<String, dynamic> _buildSentencesReply(String requestId) =>
    <String, dynamic>{
      'requestId': requestId,
      'sentences': const <Map<String, dynamic>>[_askedJson],
      'readFromOffset': 0,
      'isSectionStart': true,
      'isSectionEnd': false,
    };

const ReadAloudSentencesEntity _sentencesAnswer = ReadAloudSentencesEntity(
  sentences: <ReadAloudSentenceEntity>[_asked],
  readFromOffset: 0,
  isSectionStart: true,
  isSectionEnd: false,
);

/// A reply holding the sentence [_saidJson], under [requestId].
Map<String, dynamic> _buildBeforeReply(String requestId) => <String, dynamic>{
  'requestId': requestId,
  'sentence': _saidJson,
  'isSectionStart': false,
};

const ReadAloudSentenceBeforeEntity _beforeAnswer =
    ReadAloudSentenceBeforeEntity(sentence: _said, isSectionStart: false);

const Map<String, dynamic> _paragraphRangeJson = <String, dynamic>{
  'elementId': 'p1',
  'startCfi': 'epubcfi(/6/4!/4/2/1:0)',
  'endCfi': 'epubcfi(/6/4!/4/2/1:6)',
  'length': 6,
};
const ReadAloudElementRangeEntity _paragraphRange = ReadAloudElementRangeEntity(
  elementId: 'p1',
  startCfi: 'epubcfi(/6/4!/4/2/1:0)',
  endCfi: 'epubcfi(/6/4!/4/2/1:6)',
  length: 6,
);

/// A reply holding the one range [_paragraphRangeJson], under [requestId].
Map<String, dynamic> _buildRangesReply(String requestId) => <String, dynamic>{
  'requestId': requestId,
  'ranges': const <Map<String, dynamic>?>[_paragraphRangeJson],
};

/// The payloads of every message sent so far, in order. Reads the captured
/// calls once: mocktail does not capture a verified call a second time.
List<BridgeMessageDto> _readSentMessages(MockBridgeWebViewDataSource source) =>
    verify(
      () => source.send(captureAny()),
    ).captured.cast<BridgeMessageDto>().toList();

String _readRequestId(BridgeMessageDto message) =>
    (message.data as Map<String, dynamic>)['requestId'] as String;

/// The four methods under one shape, so a case that holds for all is written
/// once: [ask] sends the question; [answer] and [answerOtherwise] reply to a
/// requestId on that method's route with two different contents, which
/// resolve to [expected] and [otherwiseExpected].
class _SentenceQuestion {
  const _SentenceQuestion({
    required this.name,
    required this.ask,
    required this.answer,
    required this.expected,
    required this.answerOtherwise,
    required this.otherwiseExpected,
  });

  final String name;
  final Future<Object> Function(ReadAloudRepositoryImpl repository) ask;
  final void Function(MockBridgeWebViewDataSource source, String requestId)
  answer;
  final Object expected;
  final void Function(MockBridgeWebViewDataSource source, String requestId)
  answerOtherwise;
  final Object otherwiseExpected;
}

final List<_SentenceQuestion> _questions = <_SentenceQuestion>[
  _SentenceQuestion(
    name: 'getReadAloudSentences',
    ask: (ReadAloudRepositoryImpl repository) => repository
        .getReadAloudSentences(sectionHref: 'a.xhtml', cfi: null, count: 40),
    answer: (MockBridgeWebViewDataSource source, String requestId) => source
        .addMessage('readAloudSentences', _buildSentencesReply(requestId)),
    expected: _sentencesAnswer,
    answerOtherwise: (MockBridgeWebViewDataSource source, String requestId) =>
        source.addMessage('readAloudSentences', <String, dynamic>{
          'requestId': requestId,
          'sentences': const <Map<String, dynamic>>[_saidJson],
          'readFromOffset': 1,
          'isSectionStart': false,
          'isSectionEnd': true,
        }),
    otherwiseExpected: const ReadAloudSentencesEntity(
      sentences: <ReadAloudSentenceEntity>[_said],
      readFromOffset: 1,
      isSectionStart: false,
      isSectionEnd: true,
    ),
  ),
  _SentenceQuestion(
    name: 'getReadAloudSentenceBefore',
    ask: (ReadAloudRepositoryImpl repository) =>
        repository.getReadAloudSentenceBefore(
          sectionHref: 'a.xhtml',
          cfi: 'epubcfi(/6/4!/4/2/1:6)',
        ),
    answer: (MockBridgeWebViewDataSource source, String requestId) => source
        .addMessage('readAloudSentenceBefore', _buildBeforeReply(requestId)),
    expected: _beforeAnswer,
    answerOtherwise: (MockBridgeWebViewDataSource source, String requestId) =>
        source.addMessage('readAloudSentenceBefore', <String, dynamic>{
          'requestId': requestId,
          'sentence': null,
          'isSectionStart': false,
        }),
    otherwiseExpected: const ReadAloudSentenceBeforeEntity(
      sentence: null,
      isSectionStart: false,
    ),
  ),
  _SentenceQuestion(
    name: 'getElementRanges',
    ask: (ReadAloudRepositoryImpl repository) => repository.getElementRanges(
      sectionHref: 'a.xhtml',
      elementIds: <String>['p1'],
    ),
    answer: (MockBridgeWebViewDataSource source, String requestId) => source
        .addMessage('readAloudElementRanges', _buildRangesReply(requestId)),
    expected: const <ReadAloudElementRangeEntity?>[_paragraphRange],
    answerOtherwise: (MockBridgeWebViewDataSource source, String requestId) =>
        source.addMessage('readAloudElementRanges', <String, dynamic>{
          'requestId': requestId,
          'ranges': const <Map<String, dynamic>?>[null],
        }),
    otherwiseExpected: const <ReadAloudElementRangeEntity?>[null],
  ),
  _SentenceQuestion(
    name: 'getOffsetInRange',
    ask: (ReadAloudRepositoryImpl repository) => repository.getOffsetInRange(
      sectionHref: 'a.xhtml',
      startCfi: 'epubcfi(/6/4!/4/2/1:0)',
      endCfi: 'epubcfi(/6/4!/4/2/1:6)',
      cfi: 'epubcfi(/6/4!/4/2/1:3)',
    ),
    answer: (MockBridgeWebViewDataSource source, String requestId) =>
        source.addMessage('readAloudOffsetInRange', <String, dynamic>{
          'requestId': requestId,
          'offset': 3,
        }),
    expected: 3,
    answerOtherwise: (MockBridgeWebViewDataSource source, String requestId) =>
        source.addMessage('readAloudOffsetInRange', <String, dynamic>{
          'requestId': requestId,
          'offset': 0,
        }),
    otherwiseExpected: 0,
  ),
];

/// What the repository listens to all the time: the chapter titles.
const int _idleListenerCount = 1;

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

  group('getReadAloudSentences', () {
    test('[D1] sends readAloudSentences with a null cfi for the section '
        'start and a fresh requestId', () async {
      final Future<ReadAloudSentencesEntity> result = repository
          .getReadAloudSentences(sectionHref: 'a.xhtml', cfi: null, count: 40);

      final List<BridgeMessageDto> sent = _readSentMessages(dataSource);
      expect(sent, hasLength(1));
      expect(sent.single.route, 'readAloudSentences');
      final String requestId = _readRequestId(sent.single);
      expect(requestId, isNotEmpty);
      // The null cfi is written out: the renderer refuses a request without
      // the key.
      expect(sent.single.data, <String, dynamic>{
        'requestId': requestId,
        'sectionHref': 'a.xhtml',
        'cfi': null,
        'count': 40,
        'withReadings': false,
      });

      dataSource.addMessage(
        'readAloudSentences',
        _buildSentencesReply(requestId),
      );
      await result;
    });

    test('[D1] sends readAloudSentences from a CFI', () async {
      final Future<ReadAloudSentencesEntity> result = repository
          .getReadAloudSentences(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:3)',
            count: 2,
            withReadings: true,
          );

      final BridgeMessageDto sent = _readSentMessages(dataSource).single;
      final String requestId = _readRequestId(sent);
      expect(sent.route, 'readAloudSentences');
      expect(sent.data, <String, dynamic>{
        'requestId': requestId,
        'sectionHref': 'a.xhtml',
        'cfi': 'epubcfi(/6/4!/4/2/1:3)',
        'count': 2,
        'withReadings': true,
      });

      dataSource.addMessage(
        'readAloudSentences',
        _buildSentencesReply(requestId),
      );
      await result;
    });

    test('[D1] returns the reply for its requestId as an entity', () async {
      final Future<ReadAloudSentencesEntity> result = repository
          .getReadAloudSentences(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:2)',
            count: 2,
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.addMessage('readAloudSentences', <String, dynamic>{
        'requestId': requestId,
        'sentences': const <Map<String, dynamic>>[_askedJson, _saidJson],
        'readFromOffset': 2,
        'isSectionStart': false,
        'isSectionEnd': true,
      });

      expect(
        await result,
        const ReadAloudSentencesEntity(
          sentences: <ReadAloudSentenceEntity>[_asked, _said],
          readFromOffset: 2,
          isSectionStart: false,
          isSectionEnd: true,
        ),
      );
    });

    test('[D1] returns an empty list for a reply with no sentences', () async {
      final Future<ReadAloudSentencesEntity> result = repository
          .getReadAloudSentences(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:9)',
            count: 40,
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.addMessage('readAloudSentences', <String, dynamic>{
        'requestId': requestId,
        'sentences': const <Map<String, dynamic>>[],
        'readFromOffset': 0,
        'isSectionStart': false,
        'isSectionEnd': true,
      });

      expect(
        await result,
        const ReadAloudSentencesEntity(
          sentences: <ReadAloudSentenceEntity>[],
          readFromOffset: 0,
          isSectionStart: false,
          isSectionEnd: true,
        ),
      );
    });
  });

  group('getReadAloudSentenceBefore', () {
    for (final String? cfi in <String?>['epubcfi(/6/4!/4/2/1:6)', null]) {
      test('[D2] sends readAloudSentenceBefore with the CFI, or an explicit '
          'null for the section end (cfi: $cfi)', () async {
        final Future<ReadAloudSentenceBeforeEntity> result = repository
            .getReadAloudSentenceBefore(sectionHref: 'a.xhtml', cfi: cfi);

        final BridgeMessageDto sent = _readSentMessages(dataSource).single;
        final String requestId = _readRequestId(sent);
        expect(requestId, isNotEmpty);
        expect(sent.route, 'readAloudSentenceBefore');
        expect(sent.data, <String, dynamic>{
          'requestId': requestId,
          'sectionHref': 'a.xhtml',
          'cfi': cfi,
        });

        dataSource.addMessage(
          'readAloudSentenceBefore',
          _buildBeforeReply(requestId),
        );
        await result;
      });
    }

    test('[D2] returns the sentence before', () async {
      final Future<ReadAloudSentenceBeforeEntity> result = repository
          .getReadAloudSentenceBefore(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:3)',
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.addMessage('readAloudSentenceBefore', <String, dynamic>{
        'requestId': requestId,
        'sentence': _askedJson,
        'isSectionStart': true,
      });

      expect(
        await result,
        const ReadAloudSentenceBeforeEntity(
          sentence: _asked,
          isSectionStart: true,
        ),
      );
    });

    test('[D2] returns none when no sentence comes before', () async {
      final Future<ReadAloudSentenceBeforeEntity> result = repository
          .getReadAloudSentenceBefore(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:0)',
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.addMessage('readAloudSentenceBefore', <String, dynamic>{
        'requestId': requestId,
        'sentence': null,
        'isSectionStart': false,
      });

      expect(
        await result,
        const ReadAloudSentenceBeforeEntity(
          sentence: null,
          isSectionStart: false,
        ),
      );
    });
  });

  group('getElementRanges', () {
    test('[D7] sends readAloudElementRanges with the ids in the order '
        'asked, a repeated id kept', () async {
      final Future<List<ReadAloudElementRangeEntity?>> result = repository
          .getElementRanges(
            sectionHref: 'a.xhtml',
            elementIds: <String>['p2', 'p1', 'p2'],
          );

      final BridgeMessageDto sent = _readSentMessages(dataSource).single;
      final String requestId = _readRequestId(sent);
      expect(requestId, isNotEmpty);
      expect(sent.route, 'readAloudElementRanges');
      expect(sent.data, <String, dynamic>{
        'requestId': requestId,
        'sectionHref': 'a.xhtml',
        'elementIds': <String>['p2', 'p1', 'p2'],
      });

      dataSource.addMessage('readAloudElementRanges', <String, dynamic>{
        'requestId': requestId,
        'ranges': const <Map<String, dynamic>?>[
          null,
          _paragraphRangeJson,
          null,
        ],
      });
      await result;
    });

    test('[D7] returns a null for each id with no range, in place', () async {
      final Future<List<ReadAloudElementRangeEntity?>> result = repository
          .getElementRanges(
            sectionHref: 'a.xhtml',
            elementIds: <String>['missing', 'p1', 'hidden'],
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.addMessage('readAloudElementRanges', <String, dynamic>{
        'requestId': requestId,
        'ranges': const <Map<String, dynamic>?>[
          null,
          _paragraphRangeJson,
          null,
        ],
      });

      expect(await result, const <ReadAloudElementRangeEntity?>[
        null,
        _paragraphRange,
        null,
      ]);
    });

    test('[D7] asks for no ids and returns no ranges', () async {
      final Future<List<ReadAloudElementRangeEntity?>> result = repository
          .getElementRanges(sectionHref: 'a.xhtml', elementIds: <String>[]);
      final BridgeMessageDto sent = _readSentMessages(dataSource).single;
      final String requestId = _readRequestId(sent);
      expect((sent.data as Map<String, dynamic>)['elementIds'], isEmpty);

      dataSource.addMessage('readAloudElementRanges', <String, dynamic>{
        'requestId': requestId,
        'ranges': const <Map<String, dynamic>?>[],
      });

      expect(await result, isEmpty);
    });
  });

  group('getOffsetInRange', () {
    test('[D8] sends readAloudOffsetInRange with the three positions and '
        'returns the offset', () async {
      final Future<int> result = repository.getOffsetInRange(
        sectionHref: 'a.xhtml',
        startCfi: 'epubcfi(/6/4!/4/2/1:0)',
        endCfi: 'epubcfi(/6/4!/4/2/1:6)',
        cfi: 'epubcfi(/6/4!/4/2/1:4)',
      );

      final BridgeMessageDto sent = _readSentMessages(dataSource).single;
      final String requestId = _readRequestId(sent);
      expect(requestId, isNotEmpty);
      expect(sent.route, 'readAloudOffsetInRange');
      expect(sent.data, <String, dynamic>{
        'requestId': requestId,
        'sectionHref': 'a.xhtml',
        'startCfi': 'epubcfi(/6/4!/4/2/1:0)',
        'endCfi': 'epubcfi(/6/4!/4/2/1:6)',
        'cfi': 'epubcfi(/6/4!/4/2/1:4)',
      });

      dataSource.addMessage('readAloudOffsetInRange', <String, dynamic>{
        'requestId': requestId,
        'offset': 4,
      });
      expect(await result, 4);
    });
  });

  test('[D3] the four questions never share a requestId, so a failure for '
      'one is never read as a failure for another', () async {
    final Future<Object> sentences = _questions[0].ask(repository);
    final Future<Object> before = _questions[1].ask(repository);
    final Future<Object> ranges = _questions[2].ask(repository);
    final Future<Object> offset = _questions[3].ask(repository);
    final List<String> requestIds = _readSentMessages(
      dataSource,
    ).map(_readRequestId).toList();
    expect(requestIds.toSet(), hasLength(4));

    dataSource.addMessage('readAloudSentencesFailed', <String, dynamic>{
      'requestId': requestIds[0],
    });
    _questions[1].answer(dataSource, requestIds[1]);
    _questions[2].answer(dataSource, requestIds[2]);
    _questions[3].answer(dataSource, requestIds[3]);

    await expectLater(sentences, throwsA(isA<ReadAloudSectionTextException>()));
    expect(await before, _questions[1].expected);
    expect(await ranges, _questions[2].expected);
    expect(await offset, _questions[3].expected);
  });

  for (final _SentenceQuestion question in _questions) {
    group('${question.name} — requestId matching and lifetime', () {
      test('[D3] each call sends a new requestId', () async {
        final Future<Object> first = question.ask(repository);
        final Future<Object> second = question.ask(repository);

        final List<BridgeMessageDto> sent = _readSentMessages(dataSource);
        final String firstId = _readRequestId(sent[0]);
        final String secondId = _readRequestId(sent[1]);
        expect(firstId, isNot(secondId));

        question.answer(dataSource, firstId);
        question.answer(dataSource, secondId);
        await first;
        await second;
      });

      test('[D4] a payload that is not an object is no answer: it keeps '
          'waiting', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        for (final String route in <String>[
          'readAloudSentences',
          'readAloudSentenceBefore',
          'readAloudElementRanges',
          'readAloudOffsetInRange',
          'readAloudSentencesFailed',
        ]) {
          dataSource.addMessage(route, requestId);
        }
        question.answer(dataSource, requestId);

        expect(await result, question.expected);
      });

      test('[D3] ignores a reply under another requestId', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answerOtherwise(dataSource, 'other');
        question.answer(dataSource, requestId);

        expect(await result, question.expected);
      });

      test('[D3] two calls in flight each get their own reply, answered in '
          'reverse order', () async {
        final Future<Object> first = question.ask(repository);
        final Future<Object> second = question.ask(repository);
        final List<BridgeMessageDto> sent = _readSentMessages(dataSource);
        final String firstId = _readRequestId(sent[0]);
        final String secondId = _readRequestId(sent[1]);

        question.answerOtherwise(dataSource, secondId);
        question.answer(dataSource, firstId);

        expect(await first, question.expected);
        expect(await second, question.otherwiseExpected);
      });

      test(
        '[D4] throws ReadAloudSectionTextException on readAloudSentencesFailed '
        'for its requestId',
        () async {
          final Future<Object> result = question.ask(repository);
          final String requestId = _readRequestId(
            _readSentMessages(dataSource).single,
          );

          dataSource.addMessage('readAloudSentencesFailed', <String, dynamic>{
            'requestId': requestId,
          });

          await expectLater(
            result,
            throwsA(isA<ReadAloudSectionTextException>()),
          );
        },
      );

      test(
        '[D4] ignores readAloudSentencesFailed for another requestId',
        () async {
          final Future<Object> result = question.ask(repository);
          final String requestId = _readRequestId(
            _readSentMessages(dataSource).single,
          );

          dataSource.addMessage('readAloudSentencesFailed', <String, dynamic>{
            'requestId': 'other',
          });
          question.answer(dataSource, requestId);

          expect(await result, question.expected);
        },
      );

      test('[D6] stops listening once it has an answer', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );
        expect(dataSource.listenerCount, greaterThan(_idleListenerCount));

        question.answer(dataSource, requestId);
        await result;

        expect(dataSource.listenerCount, _idleListenerCount);
      });

      test('[D6] stops listening after a failure', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<ReadAloudSectionTextException>()),
        );

        dataSource.addMessage('readAloudSentencesFailed', <String, dynamic>{
          'requestId': requestId,
        });
        await expectation;

        expect(dataSource.listenerCount, _idleListenerCount);
      });

      test('[D6] a second reply for the same requestId after the first is '
          'harmless', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answer(dataSource, requestId);
        dataSource.addMessage('readAloudSentencesFailed', <String, dynamic>{
          'requestId': requestId,
        });

        expect(await result, question.expected);
      });

      // The listeners are cancelled only after the answer is awaited, so a
      // message delivered in the same turn still reaches them.
      test('[D6] a second reply for the same requestId in the same turn is '
          'harmless; the first is the answer', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answer(dataSource, requestId);
        question.answerOtherwise(dataSource, requestId);

        expect(await result, question.expected);
      });

      test('[D6] a reply after a failure for the same requestId is harmless; '
          'the failure stands', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        dataSource.addMessage('readAloudSentencesFailed', <String, dynamic>{
          'requestId': requestId,
        });
        question.answer(dataSource, requestId);

        await expectLater(
          result,
          throwsA(isA<ReadAloudSectionTextException>()),
        );
      });

      test('[D10] the reader closing ends a pending call at once with '
          'BridgeNoReplyException, and it stops listening', () async {
        final Future<Object> result = question.ask(repository);
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<BridgeNoReplyException>()),
        );

        await dataSource.closeReader();
        await expectation;

        expect(dataSource.listenerCount, isZero);
      });

      test('[D10] the reader closing right after the reply leaves the reply '
          'as the answer', () async {
        final Future<Object> result = question.ask(repository);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answer(dataSource, requestId);
        final Future<void> closed = dataSource.closeReader();

        expect(await result, question.expected);
        await closed;
      });

      test('[D5] [D6] gives up with BridgeNoReplyException after 60 '
          'seconds, and stops listening', () async {
        late Future<Object> result;
        late MockBridgeWebViewDataSource zonedSource;
        bool listeningAt59 = false;

        fakeAsync((FakeAsync async) {
          // Built inside the fake zone, so the timer runs on its clock.
          zonedSource = MockBridgeWebViewDataSource();
          result = question.ask(ReadAloudRepositoryImpl(zonedSource));
          // The error is read below, outside the zone; keep it from counting
          // as unhandled meanwhile.
          result.ignore();

          async
            ..elapse(const Duration(seconds: 59))
            ..flushMicrotasks();
          listeningAt59 = zonedSource.listenerCount > _idleListenerCount;

          async
            ..elapse(const Duration(seconds: 1))
            ..flushMicrotasks();
        });

        // The give-up is the timeout firing: the listeners are there a second
        // before it.
        expect(listeningAt59, isTrue);
        await expectLater(result, throwsA(isA<BridgeNoReplyException>()));
        // A listener is cancelled after awaiting the cancel before it, whose
        // already-completed future resumes on the real event loop, not the fake
        // clock; so they are counted once the give-up has settled.
        expect(zonedSource.listenerCount, _idleListenerCount);
      });
    });
  }

  group('a reply this build cannot read', () {
    Future<void> expectSkipped(
      Future<Object> Function() ask,
      String route,
      Map<String, dynamic> data,
    ) async {
      final List<Object> errors = <Object>[];
      bool isAnswered = false;
      runZonedGuarded(() {
        unawaited(ask().then((Object _) => isAnswered = true));
      }, (Object error, StackTrace _) => errors.add(error));

      dataSource.addMessage(route, data);
      await pumpEventQueue();

      expect(errors, isEmpty);
      expect(isAnswered, isFalse);
    }

    test('[D4] a range without its length is skipped, never an '
        'answer', () async {
      await expectSkipped(
        () => _questions[2].ask(repository),
        'readAloudElementRanges',
        <String, dynamic>{
          'requestId': '1',
          'ranges': <Map<String, dynamic>>[
            <String, dynamic>{
              'elementId': 'p2',
              'startCfi': 'epubcfi(/6/4!/4/4/1:0)',
              'endCfi': 'epubcfi(/6/4!/4/4/1:9)',
            },
          ],
        },
      );
    });

    test('[D4] an offset written as text is skipped, never an '
        'answer', () async {
      await expectSkipped(
        () => _questions[3].ask(repository),
        'readAloudOffsetInRange',
        <String, dynamic>{'requestId': '1', 'offset': '6'},
      );
    });
  });
}
