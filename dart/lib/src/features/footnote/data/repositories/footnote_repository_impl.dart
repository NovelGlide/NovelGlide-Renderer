import 'dart:async';

import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/footnote/data/data_transfer_objects/footnote_data_dto.dart';
import 'package:novel_glide_renderer/src/features/footnote/data/data_transfer_objects/footnote_href_dto.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/entities/footnote_entity.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/exceptions/footnote_load_exception.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/repositories/footnote_repository.dart';

class FootnoteRepositoryImpl implements FootnoteRepository {
  FootnoteRepositoryImpl(this._dataSource);

  /// How long [getFootnote] waits for any reply from the renderer. The
  /// note is laid out from its section, which the renderer fetches with the
  /// same 30 s abort as a section read aloud, then answers
  /// `footnoteContentFailed`; this wait only fires when no reply comes at all.
  static const Duration _footnoteReplyTimeout = Duration(seconds: 60);

  final BridgeWebViewDataSource _dataSource;

  @override
  Future<FootnoteEntity> getFootnote(String href) async {
    final Completer<FootnoteEntity> reply = Completer<FootnoteEntity>();

    void onCompleteWithFailure() {
      if (!reply.isCompleted) {
        reply.completeError(const FootnoteLoadException());
      }
    }

    // These streams end only when the reader closes, so either one ending
    // means no answer is coming.
    final StreamSubscription<FootnoteEntity> contentSubscription = _dataSource
        .watchPayload('footnoteContent')
        .map(
          (Map<String, dynamic> data) =>
              FootnoteDataDto.fromJson(data).toDomain(),
        )
        .skipMalformed()
        .where((FootnoteEntity footnote) => footnote.href == href)
        .listen((FootnoteEntity footnote) {
          if (!reply.isCompleted) {
            reply.complete(footnote);
          }
        }, onDone: onCompleteWithFailure);
    final StreamSubscription<String> failedSubscription = _dataSource
        .watchPayload('footnoteContentFailed')
        .map(FootnoteHrefDto.fromJson)
        .map((FootnoteHrefDto failed) => failed.href)
        .skipMalformed()
        .where((String failedHref) => failedHref == href)
        .listen(
          (String _) => onCompleteWithFailure(),
          onDone: onCompleteWithFailure,
        );

    try {
      return await reply.future.timeout(_footnoteReplyTimeout);
    } on TimeoutException catch (_, stackTrace) {
      Error.throwWithStackTrace(const FootnoteLoadException(), stackTrace);
    } finally {
      await contentSubscription.cancel();
      await failedSubscription.cancel();
    }
  }

  @override
  Stream<String> get onFootnoteClick => _dataSource
      .watchPayload('footnoteClick')
      .map((Map<String, dynamic> data) => FootnoteHrefDto.fromJson(data).href)
      .skipMalformed();
}
