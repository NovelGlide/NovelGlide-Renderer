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
//   ReaderSectionTextException.
// - [D5] no reply within 60 seconds throws ReaderBridgeNoReplyException.
// - [D6] once answered, the call stops listening.
// - [D10] the reader closing, which ends the data source's streams, ends a
//   pending call at once with ReaderBridgeNoReplyException.
//
// Techniques: contract (the literal payload sent), state-based verification
// on the reply streams' listeners, error guessing (replies and failures under
// another requestId, a late second message).

import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_core_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_element_range_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentences_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_section_text_exception.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../../../helpers/reader_mocks.dart';

class _MockWebViewController extends Mock implements WebViewController {}

const ReaderReadAloudSentenceDto _askedDto = ReaderReadAloudSentenceDto(
  text: '他問。',
  startCfi: 'epubcfi(/6/4!/4/2/1:0)',
  endCfi: 'epubcfi(/6/4!/4/2/1:3)',
);
const ReaderReadAloudSentenceDto _saidDto = ReaderReadAloudSentenceDto(
  text: '我說。',
  startCfi: 'epubcfi(/6/4!/4/2/1:3)',
  endCfi: 'epubcfi(/6/4!/4/2/1:6)',
);
const ReaderReadAloudSentenceEntity _asked = ReaderReadAloudSentenceEntity(
  text: '他問。',
  startCfi: 'epubcfi(/6/4!/4/2/1:0)',
  endCfi: 'epubcfi(/6/4!/4/2/1:3)',
);
const ReaderReadAloudSentenceEntity _said = ReaderReadAloudSentenceEntity(
  text: '我說。',
  startCfi: 'epubcfi(/6/4!/4/2/1:3)',
  endCfi: 'epubcfi(/6/4!/4/2/1:6)',
);

/// A reply holding the one sentence [_askedDto], under [requestId].
ReaderReadAloudSentencesDto _buildSentencesReply(String requestId) =>
    ReaderReadAloudSentencesDto(
      requestId: requestId,
      sentences: const <ReaderReadAloudSentenceDto>[_askedDto],
      readFromOffset: 0,
      isSectionStart: true,
      isSectionEnd: false,
    );

const ReaderReadAloudSentencesEntity _sentencesAnswer =
    ReaderReadAloudSentencesEntity(
      sentences: <ReaderReadAloudSentenceEntity>[_asked],
      readFromOffset: 0,
      isSectionStart: true,
      isSectionEnd: false,
    );

/// A reply holding the sentence [_saidDto], under [requestId].
ReaderReadAloudSentenceBeforeDto _buildBeforeReply(String requestId) =>
    ReaderReadAloudSentenceBeforeDto(
      requestId: requestId,
      sentence: _saidDto,
      isSectionStart: false,
    );

const ReaderReadAloudSentenceBeforeEntity _beforeAnswer =
    ReaderReadAloudSentenceBeforeEntity(sentence: _said, isSectionStart: false);

const ReaderReadAloudElementRangeDto _paragraphRangeDto =
    ReaderReadAloudElementRangeDto(
      elementId: 'p1',
      startCfi: 'epubcfi(/6/4!/4/2/1:0)',
      endCfi: 'epubcfi(/6/4!/4/2/1:6)',
      length: 6,
    );
const ReaderReadAloudElementRangeEntity _paragraphRange =
    ReaderReadAloudElementRangeEntity(
      elementId: 'p1',
      startCfi: 'epubcfi(/6/4!/4/2/1:0)',
      endCfi: 'epubcfi(/6/4!/4/2/1:6)',
      length: 6,
    );

/// A reply holding the one range [_paragraphRangeDto], under [requestId].
ReaderReadAloudElementRangesDto _buildRangesReply(String requestId) =>
    ReaderReadAloudElementRangesDto(
      requestId: requestId,
      ranges: const <ReaderReadAloudElementRangeDto?>[_paragraphRangeDto],
    );

ReaderCoreWebViewRepositoryImpl _createRepository(
  MockReaderWebViewDataSource dataSource,
) => ReaderCoreWebViewRepositoryImpl(
  _MockWebViewController(),
  dataSource,
  MockReaderServerRepository(),
);

/// The payloads of every message sent so far, in order. Reads the captured
/// calls once: mocktail does not capture a verified call a second time.
List<ReaderWebMessageDto> _readSentMessages(
  MockReaderWebViewDataSource source,
) => verify(
  () => source.send(captureAny()),
).captured.cast<ReaderWebMessageDto>().toList();

String _readRequestId(ReaderWebMessageDto message) =>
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
    required this.readReplies,
    required this.readOtherMethodReplies,
  });

  final String name;
  final Future<Object> Function(ReaderCoreWebViewRepositoryImpl repo) ask;
  final void Function(MockReaderWebViewDataSource source, String requestId)
  answer;
  final Object expected;
  final void Function(MockReaderWebViewDataSource source, String requestId)
  answerOtherwise;
  final Object otherwiseExpected;

  /// The controller of this method's own reply stream.
  final StreamController<Object> Function(MockReaderWebViewDataSource source)
  readReplies;

  /// The controller of another method's reply stream, which this method
  /// never listens to.
  final StreamController<Object> Function(MockReaderWebViewDataSource source)
  readOtherMethodReplies;
}

final List<_SentenceQuestion> _questions = <_SentenceQuestion>[
  _SentenceQuestion(
    name: 'getReadAloudSentences',
    ask: (ReaderCoreWebViewRepositoryImpl repo) => repo.getReadAloudSentences(
      sectionHref: 'a.xhtml',
      cfi: null,
      count: 40,
    ),
    answer: (MockReaderWebViewDataSource source, String requestId) => source
        .onReadAloudSentencesController
        .add(_buildSentencesReply(requestId)),
    expected: _sentencesAnswer,
    answerOtherwise: (MockReaderWebViewDataSource source, String requestId) =>
        source.onReadAloudSentencesController.add(
          ReaderReadAloudSentencesDto(
            requestId: requestId,
            sentences: const <ReaderReadAloudSentenceDto>[_saidDto],
            readFromOffset: 1,
            isSectionStart: false,
            isSectionEnd: true,
          ),
        ),
    otherwiseExpected: const ReaderReadAloudSentencesEntity(
      sentences: <ReaderReadAloudSentenceEntity>[_said],
      readFromOffset: 1,
      isSectionStart: false,
      isSectionEnd: true,
    ),
    readReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudSentencesController,
    readOtherMethodReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudSentenceBeforeController,
  ),
  _SentenceQuestion(
    name: 'getReadAloudSentenceBefore',
    ask: (ReaderCoreWebViewRepositoryImpl repo) =>
        repo.getReadAloudSentenceBefore(
          sectionHref: 'a.xhtml',
          cfi: 'epubcfi(/6/4!/4/2/1:6)',
        ),
    answer: (MockReaderWebViewDataSource source, String requestId) => source
        .onReadAloudSentenceBeforeController
        .add(_buildBeforeReply(requestId)),
    expected: _beforeAnswer,
    answerOtherwise: (MockReaderWebViewDataSource source, String requestId) =>
        source.onReadAloudSentenceBeforeController.add(
          ReaderReadAloudSentenceBeforeDto(
            requestId: requestId,
            sentence: null,
            isSectionStart: false,
          ),
        ),
    otherwiseExpected: const ReaderReadAloudSentenceBeforeEntity(
      sentence: null,
      isSectionStart: false,
    ),
    readReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudSentenceBeforeController,
    readOtherMethodReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudSentencesController,
  ),
  _SentenceQuestion(
    name: 'getElementRanges',
    ask: (ReaderCoreWebViewRepositoryImpl repo) => repo.getElementRanges(
      sectionHref: 'a.xhtml',
      elementIds: <String>['p1'],
    ),
    answer: (MockReaderWebViewDataSource source, String requestId) => source
        .onReadAloudElementRangesController
        .add(_buildRangesReply(requestId)),
    expected: const <ReaderReadAloudElementRangeEntity?>[_paragraphRange],
    answerOtherwise: (MockReaderWebViewDataSource source, String requestId) =>
        source.onReadAloudElementRangesController.add(
          ReaderReadAloudElementRangesDto(
            requestId: requestId,
            ranges: const <ReaderReadAloudElementRangeDto?>[null],
          ),
        ),
    otherwiseExpected: const <ReaderReadAloudElementRangeEntity?>[null],
    readReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudElementRangesController,
    readOtherMethodReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudOffsetInRangeController,
  ),
  _SentenceQuestion(
    name: 'getOffsetInRange',
    ask: (ReaderCoreWebViewRepositoryImpl repo) => repo.getOffsetInRange(
      sectionHref: 'a.xhtml',
      startCfi: 'epubcfi(/6/4!/4/2/1:0)',
      endCfi: 'epubcfi(/6/4!/4/2/1:6)',
      cfi: 'epubcfi(/6/4!/4/2/1:3)',
    ),
    answer: (MockReaderWebViewDataSource source, String requestId) => source
        .onReadAloudOffsetInRangeController
        .add(ReaderReadAloudOffsetInRangeDto(requestId: requestId, offset: 3)),
    expected: 3,
    answerOtherwise: (MockReaderWebViewDataSource source, String requestId) =>
        source.onReadAloudOffsetInRangeController.add(
          ReaderReadAloudOffsetInRangeDto(requestId: requestId, offset: 0),
        ),
    otherwiseExpected: 0,
    readReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudOffsetInRangeController,
    readOtherMethodReplies: (MockReaderWebViewDataSource source) =>
        source.onReadAloudElementRangesController,
  ),
];

void main() {
  late MockReaderWebViewDataSource dataSource;
  late ReaderCoreWebViewRepositoryImpl repo;

  setUpAll(() {
    registerFallbackValue(const ReaderWebMessageDto(route: 'test'));
  });

  setUp(() {
    dataSource = MockReaderWebViewDataSource();
    repo = _createRepository(dataSource);
  });

  group('getReadAloudSentences', () {
    test('[D1] sends readAloudSentences with a null cfi for the section '
        'start and a fresh requestId', () async {
      final Future<ReaderReadAloudSentencesEntity> result = repo
          .getReadAloudSentences(sectionHref: 'a.xhtml', cfi: null, count: 40);

      final List<ReaderWebMessageDto> sent = _readSentMessages(dataSource);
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
      });

      dataSource.onReadAloudSentencesController.add(
        _buildSentencesReply(requestId),
      );
      await result;
    });

    test('[D1] sends readAloudSentences from a CFI', () async {
      final Future<ReaderReadAloudSentencesEntity> result = repo
          .getReadAloudSentences(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:3)',
            count: 2,
          );

      final ReaderWebMessageDto sent = _readSentMessages(dataSource).single;
      final String requestId = _readRequestId(sent);
      expect(sent.route, 'readAloudSentences');
      expect(sent.data, <String, dynamic>{
        'requestId': requestId,
        'sectionHref': 'a.xhtml',
        'cfi': 'epubcfi(/6/4!/4/2/1:3)',
        'count': 2,
      });

      dataSource.onReadAloudSentencesController.add(
        _buildSentencesReply(requestId),
      );
      await result;
    });

    test('[D1] returns the reply for its requestId as an entity', () async {
      final Future<ReaderReadAloudSentencesEntity> result = repo
          .getReadAloudSentences(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:2)',
            count: 2,
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.onReadAloudSentencesController.add(
        ReaderReadAloudSentencesDto(
          requestId: requestId,
          sentences: const <ReaderReadAloudSentenceDto>[_askedDto, _saidDto],
          readFromOffset: 2,
          isSectionStart: false,
          isSectionEnd: true,
        ),
      );

      expect(
        await result,
        const ReaderReadAloudSentencesEntity(
          sentences: <ReaderReadAloudSentenceEntity>[_asked, _said],
          readFromOffset: 2,
          isSectionStart: false,
          isSectionEnd: true,
        ),
      );
    });

    test('[D1] returns an empty list for a reply with no sentences', () async {
      final Future<ReaderReadAloudSentencesEntity> result = repo
          .getReadAloudSentences(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:9)',
            count: 40,
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.onReadAloudSentencesController.add(
        ReaderReadAloudSentencesDto(
          requestId: requestId,
          sentences: const <ReaderReadAloudSentenceDto>[],
          readFromOffset: 0,
          isSectionStart: false,
          isSectionEnd: true,
        ),
      );

      expect(
        await result,
        const ReaderReadAloudSentencesEntity(
          sentences: <ReaderReadAloudSentenceEntity>[],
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
        final Future<ReaderReadAloudSentenceBeforeEntity> result = repo
            .getReadAloudSentenceBefore(sectionHref: 'a.xhtml', cfi: cfi);

        final ReaderWebMessageDto sent = _readSentMessages(dataSource).single;
        final String requestId = _readRequestId(sent);
        expect(requestId, isNotEmpty);
        expect(sent.route, 'readAloudSentenceBefore');
        expect(sent.data, <String, dynamic>{
          'requestId': requestId,
          'sectionHref': 'a.xhtml',
          'cfi': cfi,
        });

        dataSource.onReadAloudSentenceBeforeController.add(
          _buildBeforeReply(requestId),
        );
        await result;
      });
    }

    test('[D2] returns the sentence before', () async {
      final Future<ReaderReadAloudSentenceBeforeEntity> result = repo
          .getReadAloudSentenceBefore(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:3)',
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.onReadAloudSentenceBeforeController.add(
        ReaderReadAloudSentenceBeforeDto(
          requestId: requestId,
          sentence: _askedDto,
          isSectionStart: true,
        ),
      );

      expect(
        await result,
        const ReaderReadAloudSentenceBeforeEntity(
          sentence: _asked,
          isSectionStart: true,
        ),
      );
    });

    test('[D2] returns none when no sentence comes before', () async {
      final Future<ReaderReadAloudSentenceBeforeEntity> result = repo
          .getReadAloudSentenceBefore(
            sectionHref: 'a.xhtml',
            cfi: 'epubcfi(/6/4!/4/2/1:0)',
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.onReadAloudSentenceBeforeController.add(
        ReaderReadAloudSentenceBeforeDto(
          requestId: requestId,
          sentence: null,
          isSectionStart: false,
        ),
      );

      expect(
        await result,
        const ReaderReadAloudSentenceBeforeEntity(
          sentence: null,
          isSectionStart: false,
        ),
      );
    });
  });

  group('getElementRanges', () {
    test('[D7] sends readAloudElementRanges with the ids in the order '
        'asked, a repeated id kept', () async {
      final Future<List<ReaderReadAloudElementRangeEntity?>> result = repo
          .getElementRanges(
            sectionHref: 'a.xhtml',
            elementIds: <String>['p2', 'p1', 'p2'],
          );

      final ReaderWebMessageDto sent = _readSentMessages(dataSource).single;
      final String requestId = _readRequestId(sent);
      expect(requestId, isNotEmpty);
      expect(sent.route, 'readAloudElementRanges');
      expect(sent.data, <String, dynamic>{
        'requestId': requestId,
        'sectionHref': 'a.xhtml',
        'elementIds': <String>['p2', 'p1', 'p2'],
      });

      dataSource.onReadAloudElementRangesController.add(
        ReaderReadAloudElementRangesDto(
          requestId: requestId,
          ranges: const <ReaderReadAloudElementRangeDto?>[
            null,
            _paragraphRangeDto,
            null,
          ],
        ),
      );
      await result;
    });

    test('[D7] returns a null for each id with no range, in place', () async {
      final Future<List<ReaderReadAloudElementRangeEntity?>> result = repo
          .getElementRanges(
            sectionHref: 'a.xhtml',
            elementIds: <String>['missing', 'p1', 'hidden'],
          );
      final String requestId = _readRequestId(
        _readSentMessages(dataSource).single,
      );

      dataSource.onReadAloudElementRangesController.add(
        ReaderReadAloudElementRangesDto(
          requestId: requestId,
          ranges: const <ReaderReadAloudElementRangeDto?>[
            null,
            _paragraphRangeDto,
            null,
          ],
        ),
      );

      expect(await result, const <ReaderReadAloudElementRangeEntity?>[
        null,
        _paragraphRange,
        null,
      ]);
    });

    test('[D7] asks for no ids and returns no ranges', () async {
      final Future<List<ReaderReadAloudElementRangeEntity?>> result = repo
          .getElementRanges(sectionHref: 'a.xhtml', elementIds: <String>[]);
      final ReaderWebMessageDto sent = _readSentMessages(dataSource).single;
      final String requestId = _readRequestId(sent);
      expect((sent.data as Map<String, dynamic>)['elementIds'], isEmpty);

      dataSource.onReadAloudElementRangesController.add(
        ReaderReadAloudElementRangesDto(
          requestId: requestId,
          ranges: const <ReaderReadAloudElementRangeDto?>[],
        ),
      );

      expect(await result, isEmpty);
    });
  });

  group('getOffsetInRange', () {
    test('[D8] sends readAloudOffsetInRange with the three positions and '
        'returns the offset', () async {
      final Future<int> result = repo.getOffsetInRange(
        sectionHref: 'a.xhtml',
        startCfi: 'epubcfi(/6/4!/4/2/1:0)',
        endCfi: 'epubcfi(/6/4!/4/2/1:6)',
        cfi: 'epubcfi(/6/4!/4/2/1:4)',
      );

      final ReaderWebMessageDto sent = _readSentMessages(dataSource).single;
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

      dataSource.onReadAloudOffsetInRangeController.add(
        ReaderReadAloudOffsetInRangeDto(requestId: requestId, offset: 4),
      );
      expect(await result, 4);
    });
  });

  test('[D3] the four questions never share a requestId, so a failure for '
      'one is never read as a failure for another', () async {
    final Future<Object> sentences = _questions[0].ask(repo);
    final Future<Object> before = _questions[1].ask(repo);
    final Future<Object> ranges = _questions[2].ask(repo);
    final Future<Object> offset = _questions[3].ask(repo);
    final List<String> requestIds = _readSentMessages(
      dataSource,
    ).map(_readRequestId).toList();
    expect(requestIds.toSet(), hasLength(4));

    dataSource.onReadAloudSentencesFailedController.add(
      ReaderReadAloudSentencesFailedDto(requestId: requestIds[0]),
    );
    _questions[1].answer(dataSource, requestIds[1]);
    _questions[2].answer(dataSource, requestIds[2]);
    _questions[3].answer(dataSource, requestIds[3]);

    await expectLater(sentences, throwsA(isA<ReaderSectionTextException>()));
    expect(await before, _questions[1].expected);
    expect(await ranges, _questions[2].expected);
    expect(await offset, _questions[3].expected);
  });

  for (final _SentenceQuestion question in _questions) {
    group('${question.name} — requestId matching and lifetime', () {
      test('[D3] each call sends a new requestId', () async {
        final Future<Object> first = question.ask(repo);
        final Future<Object> second = question.ask(repo);

        final List<ReaderWebMessageDto> sent = _readSentMessages(dataSource);
        final String firstId = _readRequestId(sent[0]);
        final String secondId = _readRequestId(sent[1]);
        expect(firstId, isNot(secondId));

        question.answer(dataSource, firstId);
        question.answer(dataSource, secondId);
        await first;
        await second;
      });

      test('[D3] ignores a reply under another requestId', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answerOtherwise(dataSource, 'other');
        question.answer(dataSource, requestId);

        expect(await result, question.expected);
      });

      test('[D3] two calls in flight each get their own reply, answered in '
          'reverse order', () async {
        final Future<Object> first = question.ask(repo);
        final Future<Object> second = question.ask(repo);
        final List<ReaderWebMessageDto> sent = _readSentMessages(dataSource);
        final String firstId = _readRequestId(sent[0]);
        final String secondId = _readRequestId(sent[1]);

        question.answerOtherwise(dataSource, secondId);
        question.answer(dataSource, firstId);

        expect(await first, question.expected);
        expect(await second, question.otherwiseExpected);
      });

      test('[D4] throws ReaderSectionTextException on readAloudSentencesFailed '
          'for its requestId', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        dataSource.onReadAloudSentencesFailedController.add(
          ReaderReadAloudSentencesFailedDto(requestId: requestId),
        );

        await expectLater(result, throwsA(isA<ReaderSectionTextException>()));
      });

      test(
        '[D4] ignores readAloudSentencesFailed for another requestId',
        () async {
          final Future<Object> result = question.ask(repo);
          final String requestId = _readRequestId(
            _readSentMessages(dataSource).single,
          );

          dataSource.onReadAloudSentencesFailedController.add(
            const ReaderReadAloudSentencesFailedDto(requestId: 'other'),
          );
          question.answer(dataSource, requestId);

          expect(await result, question.expected);
        },
      );

      test('[D6] stops listening once it has an answer', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );
        expect(question.readReplies(dataSource).hasListener, isTrue);
        expect(
          dataSource.onReadAloudSentencesFailedController.hasListener,
          isTrue,
        );

        question.answer(dataSource, requestId);
        await result;

        expect(question.readReplies(dataSource).hasListener, isFalse);
        expect(
          dataSource.onReadAloudSentencesFailedController.hasListener,
          isFalse,
        );
      });

      test('[D6] stops listening after a failure', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<ReaderSectionTextException>()),
        );

        dataSource.onReadAloudSentencesFailedController.add(
          ReaderReadAloudSentencesFailedDto(requestId: requestId),
        );
        await expectation;

        expect(question.readReplies(dataSource).hasListener, isFalse);
        expect(
          dataSource.onReadAloudSentencesFailedController.hasListener,
          isFalse,
        );
      });

      test('[D6] a second reply for the same requestId after the first is '
          'harmless', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answer(dataSource, requestId);
        dataSource.onReadAloudSentencesFailedController.add(
          ReaderReadAloudSentencesFailedDto(requestId: requestId),
        );

        expect(await result, question.expected);
      });

      // The listeners are cancelled only after the answer is awaited, so a
      // message delivered in the same turn still reaches them.
      test('[D6] a second reply for the same requestId in the same turn is '
          'harmless; the first is the answer', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answer(dataSource, requestId);
        question.answerOtherwise(dataSource, requestId);

        expect(await result, question.expected);
      });

      test('[D6] a reply after a failure for the same requestId is harmless; '
          'the failure stands', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        dataSource.onReadAloudSentencesFailedController.add(
          ReaderReadAloudSentencesFailedDto(requestId: requestId),
        );
        question.answer(dataSource, requestId);

        await expectLater(result, throwsA(isA<ReaderSectionTextException>()));
      });

      test('[D10] the reader closing ends a pending call at once with '
          'ReaderBridgeNoReplyException, and it stops listening', () async {
        final Future<Object> result = question.ask(repo);
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<ReaderBridgeNoReplyException>()),
        );

        await question.readReplies(dataSource).close();
        await expectation;

        expect(
          dataSource.onReadAloudSentencesFailedController.hasListener,
          isFalse,
        );
      });

      test('[D10] the failure stream ending first, the reply stream still '
          'open, ends a pending call the same way', () async {
        final Future<Object> result = question.ask(repo);
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<ReaderBridgeNoReplyException>()),
        );

        await dataSource.onReadAloudSentencesFailedController.close();
        await expectation;

        expect(question.readReplies(dataSource).hasListener, isFalse);
      });

      test('[D10] both streams ending together, as the reader closing ends '
          'them, end a pending call once', () async {
        final Future<Object> result = question.ask(repo);
        final Future<void> expectation = expectLater(
          result,
          throwsA(isA<ReaderBridgeNoReplyException>()),
        );

        final Future<void> repliesClosed = question
            .readReplies(dataSource)
            .close();
        final Future<void> failedClosed = dataSource
            .onReadAloudSentencesFailedController
            .close();
        await expectation;
        await repliesClosed;
        await failedClosed;
      });

      test('[D10] the reader closing right after the reply leaves the reply '
          'as the answer', () async {
        final Future<Object> result = question.ask(repo);
        final String requestId = _readRequestId(
          _readSentMessages(dataSource).single,
        );

        question.answer(dataSource, requestId);
        final Future<void> closed = question.readReplies(dataSource).close();

        expect(await result, question.expected);
        await closed;
      });

      test('[D5] [D6] gives up with ReaderBridgeNoReplyException after 60 '
          'seconds, and stops listening', () async {
        late Future<Object> result;
        late MockReaderWebViewDataSource zonedSource;
        bool listeningAt59 = false;
        bool failedListeningAt59 = false;
        bool listeningAt60 = true;
        bool otherEverListened = false;

        fakeAsync((FakeAsync async) {
          // Built inside the fake zone, so the timer runs on its clock.
          zonedSource = MockReaderWebViewDataSource();
          final StreamController<Object> other = question
              .readOtherMethodReplies(zonedSource);
          result = question.ask(_createRepository(zonedSource));
          // The error is read below, outside the zone; keep it from counting
          // as unhandled meanwhile.
          result.ignore();
          otherEverListened = other.hasListener;

          async
            ..elapse(const Duration(seconds: 59))
            ..flushMicrotasks();
          listeningAt59 = question.readReplies(zonedSource).hasListener;
          failedListeningAt59 =
              zonedSource.onReadAloudSentencesFailedController.hasListener;
          otherEverListened = otherEverListened || other.hasListener;

          async
            ..elapse(const Duration(seconds: 1))
            ..flushMicrotasks();
          listeningAt60 = question.readReplies(zonedSource).hasListener;
          otherEverListened = otherEverListened || other.hasListener;
        });

        // The give-up is the timeout firing: the listeners are there a second
        // before it, and the reply stream's is gone at it.
        expect(listeningAt59, isTrue);
        expect(failedListeningAt59, isTrue);
        expect(listeningAt60, isFalse);
        expect(otherEverListened, isFalse);
        await expectLater(result, throwsA(isA<ReaderBridgeNoReplyException>()));
        // The failure stream is cancelled after awaiting the first cancel,
        // whose already-completed future resumes on the real event loop, not
        // the fake clock; so it is read once the give-up has settled.
        expect(
          zonedSource.onReadAloudSentencesFailedController.hasListener,
          isFalse,
        );
      });
    });
  }
}
