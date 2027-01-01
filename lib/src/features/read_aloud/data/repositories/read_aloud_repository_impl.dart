import 'dart:async';

import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_element_ranges_request_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_follow_cfi_request_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_highlight_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_offset_in_range_request_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentence_before_request_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentences_request_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_spine_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_element_range_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turns_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentences_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/exceptions/read_aloud_section_text_exception.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/repositories/read_aloud_repository.dart';

class ReadAloudRepositoryImpl implements ReadAloudRepository {
  ReadAloudRepositoryImpl(this._dataSource) {
    // The renderer sends the titles once, as it opens the book. The bridge ends
    // this stream when the reader closes.
    _dataSource.watchPayload('narrationToc').listen(_onChapterTitlesSent);
  }

  /// How long [getReadAloudSentences], [getReadAloudSentenceBefore],
  /// [getElementRanges] and [getOffsetInRange] wait for any reply from the
  /// renderer.
  ///
  /// The renderer fetches the section's one entry and aborts that fetch after
  /// 30 s (`FETCH_TIMEOUT_MS` in `FoliateBookEntryLoader.ts`), then answers
  /// `readAloudSentencesFailed`, so a slow entry still gets a reply. This wait
  /// only fires when no reply comes at all, such as a WebView that is gone. It
  /// is longer than 30 s so it never races that failed reply, and leaves room
  /// to parse the section after a slow fetch.
  static const Duration _sectionTextReplyTimeout = Duration(seconds: 60);

  /// The number of read-aloud section requests sent so far, of all four
  /// routes; each takes the next number as its `requestId`, which the
  /// renderer's reply repeats. One count for all, because they share the
  /// `readAloudSentencesFailed` reply.
  int _readAloudSentencesRequestCount = 0;

  /// The book's reading order, asked of the renderer once per session; a
  /// question it did not answer is asked again next time.
  Future<ReadAloudSpineEntity>? _spine;

  /// The chapter titles by section file name, as the renderer sends them once
  /// per book open; each send replaces the whole map, so it never holds more
  /// than the book's sections.
  Map<String, String> _chapterTitles = const <String, String>{};

  /// Whether each section [getFirstReadableSection] asked about has text: a
  /// section's text does not change while the book is open. Holds at most one
  /// entry per spine section.
  final Map<String, Future<bool>> _hasTextBySection = <String, Future<bool>>{};

  final BridgeWebViewDataSource _dataSource;

  @override
  Future<ReadAloudSentencesEntity> getReadAloudSentences({
    required String sectionHref,
    required String? cfi,
    required int count,
    bool withReadings = false,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    final ReadAloudSentencesRequestDto request = ReadAloudSentencesRequestDto(
      requestId: requestId,
      sectionHref: sectionHref,
      cfi: cfi,
      count: count,
      withReadings: withReadings,
    );
    return _askReadAloudSentences<ReadAloudSentencesEntity>(
      requestId: requestId,
      request: BridgeMessageDto(
        route: 'readAloudSentences',
        data: request.toJson(),
      ),
      replies: _dataSource
          .watchPayload('readAloudSentences')
          .map(ReadAloudSentencesDto.fromJson)
          .where((ReadAloudSentencesDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReadAloudSentencesDto reply) => reply.toDomain())
          .skipMalformed(),
    );
  }

  @override
  Future<ReadAloudSentenceBeforeEntity> getReadAloudSentenceBefore({
    required String sectionHref,
    required String? cfi,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    return _askReadAloudSentences<ReadAloudSentenceBeforeEntity>(
      requestId: requestId,
      request: BridgeMessageDto(
        route: 'readAloudSentenceBefore',
        data: ReadAloudSentenceBeforeRequestDto(
          requestId: requestId,
          sectionHref: sectionHref,
          cfi: cfi,
        ).toJson(),
      ),
      replies: _dataSource
          .watchPayload('readAloudSentenceBefore')
          .map(ReadAloudSentenceBeforeDto.fromJson)
          .where((ReadAloudSentenceBeforeDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReadAloudSentenceBeforeDto reply) => reply.toDomain())
          .skipMalformed(),
    );
  }

  @override
  Future<List<ReadAloudElementRangeEntity?>> getElementRanges({
    required String sectionHref,
    required List<String> elementIds,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    return _askReadAloudSentences<List<ReadAloudElementRangeEntity?>>(
      requestId: requestId,
      request: BridgeMessageDto(
        route: 'readAloudElementRanges',
        data: ReadAloudElementRangesRequestDto(
          requestId: requestId,
          sectionHref: sectionHref,
          elementIds: elementIds,
        ).toJson(),
      ),
      replies: _dataSource
          .watchPayload('readAloudElementRanges')
          .map(ReadAloudElementRangesDto.fromJson)
          .where((ReadAloudElementRangesDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReadAloudElementRangesDto reply) => reply.toDomain())
          .skipMalformed(),
    );
  }

  @override
  Future<int> getOffsetInRange({
    required String sectionHref,
    required String startCfi,
    required String endCfi,
    required String cfi,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    return _askReadAloudSentences<int>(
      requestId: requestId,
      request: BridgeMessageDto(
        route: 'readAloudOffsetInRange',
        data: ReadAloudOffsetInRangeRequestDto(
          requestId: requestId,
          sectionHref: sectionHref,
          startCfi: startCfi,
          endCfi: endCfi,
          cfi: cfi,
        ).toJson(),
      ),
      replies: _dataSource
          .watchPayload('readAloudOffsetInRange')
          .map(ReadAloudOffsetInRangeDto.fromJson)
          .where((ReadAloudOffsetInRangeDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReadAloudOffsetInRangeDto reply) => reply.offset)
          .skipMalformed(),
    );
  }

  @override
  Future<ReadAloudSpineEntity> getSpine() async {
    final Future<ReadAloudSpineEntity> spine = _spine ??= _askSpine();
    try {
      return await spine;
    } on BridgeNoReplyException {
      // Not cached: the next caller asks again. A newer question may already
      // have replaced this one.
      if (identical(_spine, spine)) {
        _spine = null;
      }
      rethrow;
    }
  }

  @override
  Future<String?> getFirstReadableSection(List<String> sectionHrefs) async {
    String? firstReadableHref;
    for (final String sectionHref in sectionHrefs) {
      if (await _findSectionTextOnce(sectionHref)) {
        // The first one with text is the answer; the rest are not asked.
        firstReadableHref = sectionHref;
        break;
      }
    }
    return firstReadableHref;
  }

  @override
  String? getChapterTitle(String sectionHref) => _chapterTitles[sectionHref];

  @override
  Future<void> followCfiIfOffScreen(String cfi) async {
    _dataSource.send(
      BridgeMessageDto(
        route: 'narrationFollowCfi',
        data: ReadAloudFollowCfiRequestDto(cfi: cfi).toJson(),
      ),
    );
  }

  @override
  Future<void> readAloudHighlight({
    required String startCfi,
    required String endCfi,
    required String? elementId,
    required String? readFromCfi,
  }) async {
    _dataSource.send(
      BridgeMessageDto(
        route: 'readAloudHighlight',
        data: ReadAloudHighlightDto(
          startCfi: startCfi,
          endCfi: endCfi,
          elementId: elementId,
          readFromCfi: readFromCfi,
        ).toJson(),
      ),
    );
  }

  @override
  Future<void> readAloudClearHighlight() async {
    _dataSource.send(const BridgeMessageDto(route: 'readAloudClearHighlight'));
  }

  @override
  Stream<ReadAloudPageTurnsEntity> get onReadAloudPageTurns => _dataSource
      .watchPayload('readAloudPageTurns')
      .map(
        (Map<String, dynamic> data) =>
            ReadAloudPageTurnsDto.fromJson(data).toDomain(),
      )
      .skipMalformed();

  @override
  Stream<String> get onCurrentSection => _dataSource
      .watchPayload('narrationCurrentSection')
      .expand((Map<String, dynamic> data) {
        final String? sectionHref = data['sectionHref'] as String?;
        return <String>[?sectionHref];
      })
      .skipMalformed();

  String _createReadAloudSentencesRequestId() {
    _readAloudSentencesRequestCount++;
    return '$_readAloudSentencesRequestCount';
  }

  /// Sends [request] and answers the first of [replies], the replies to
  /// [requestId]; a `readAloudSentencesFailed` for [requestId] throws
  /// [ReadAloudSectionTextException] instead, and the reader closing first
  /// throws [BridgeNoReplyException].
  Future<T> _askReadAloudSentences<T>({
    required String requestId,
    required BridgeMessageDto request,
    required Stream<T> replies,
  }) async {
    // Listen before sending, so a reply cannot arrive ahead of the listeners.
    // A second message for the request can still arrive before they are
    // cancelled below, so each one completes the answer only once.
    final Completer<T> answer = Completer<T>();

    void onCompleteWithReply(T reply) {
      if (!answer.isCompleted) {
        answer.complete(reply);
      }
    }

    void onCompleteWithFailure(ReadAloudSentencesFailedDto _) {
      if (!answer.isCompleted) {
        answer.completeError(const ReadAloudSectionTextException());
      }
    }

    // The data source closes its streams only when the reader closes, all of
    // them together, so either one ending means no answer is coming.
    void onCompleteWithNoReply() {
      if (!answer.isCompleted) {
        answer.completeError(const BridgeNoReplyException());
      }
    }

    final StreamSubscription<T> replySubscription = replies.listen(
      onCompleteWithReply,
      onDone: onCompleteWithNoReply,
    );
    final StreamSubscription<ReadAloudSentencesFailedDto> failedSubscription =
        _dataSource
            .watchPayload('readAloudSentencesFailed')
            .map(ReadAloudSentencesFailedDto.fromJson)
            .skipMalformed()
            .where((ReadAloudSentencesFailedDto failed) {
              return failed.requestId == requestId;
            })
            .listen(onCompleteWithFailure, onDone: onCompleteWithNoReply);

    try {
      _dataSource.send(request);
      return await answer.future.timeout(
        _sectionTextReplyTimeout,
        onTimeout: () => throw const BridgeNoReplyException(),
      );
    } finally {
      await replySubscription.cancel();
      await failedSubscription.cancel();
    }
  }

  Future<ReadAloudSpineEntity> _askSpine() async {
    // Listen before sending, so the reply cannot arrive ahead of the listener.
    final Completer<ReadAloudSpineEntity> reply =
        Completer<ReadAloudSpineEntity>();

    // The data source closes the stream only when the reader closes.
    void onCompleteWithNoReply() {
      if (!reply.isCompleted) {
        reply.completeError(const BridgeNoReplyException());
      }
    }

    final StreamSubscription<ReadAloudSpineDto> subscription = _dataSource
        .watchPayload('readAloudSpine')
        .map(ReadAloudSpineDto.fromJson)
        .skipMalformed()
        .listen((ReadAloudSpineDto spine) {
          if (!reply.isCompleted) {
            reply.complete(spine.toDomain());
          }
        }, onDone: onCompleteWithNoReply);

    try {
      _dataSource.send(const BridgeMessageDto(route: 'readAloudSpine'));
      return await reply.future.timeout(
        const Duration(seconds: 10),
        onTimeout: () => throw const BridgeNoReplyException(),
      );
    } finally {
      await subscription.cancel();
    }
  }

  /// Keeps the titles of a `narrationToc` message, which holds them all.
  void _onChapterTitlesSent(Map<String, dynamic> data) {
    final Object? sections = data['sections'];
    if (sections is Map<String, dynamic>) {
      _chapterTitles = <String, String>{
        // Only string values; a section whose title is absent or not a string
        // has no title.
        for (final MapEntry<String, dynamic> entry in sections.entries)
          if (entry.value case final String title) entry.key: title,
      };
    }
  }

  /// [_hasSectionText] for [sectionHref], asked of the renderer once per
  /// session.
  Future<bool> _findSectionTextOnce(String sectionHref) async {
    final Future<bool> hasText = _hasTextBySection[sectionHref] ??=
        _hasSectionText(sectionHref);
    try {
      return await hasText;
    } on BridgeNoReplyException {
      _forgetSectionText(sectionHref, hasText);
      rethrow;
    } on ReadAloudSectionTextException {
      _forgetSectionText(sectionHref, hasText);
      rethrow;
    }
  }

  /// Drops [hasText], a question about [sectionHref] that got no answer to
  /// keep, so the next call asks again, as in [getSpine].
  void _forgetSectionText(String sectionHref, Future<bool> hasText) {
    if (identical(_hasTextBySection[sectionHref], hasText)) {
      _hasTextBySection.remove(sectionHref);
    }
  }

  Future<bool> _hasSectionText(String sectionHref) async {
    final ReadAloudSentencesEntity reply = await getReadAloudSentences(
      sectionHref: sectionHref,
      cfi: null,
      count: 1,
    );
    return reply.sentences.isNotEmpty;
  }
}
