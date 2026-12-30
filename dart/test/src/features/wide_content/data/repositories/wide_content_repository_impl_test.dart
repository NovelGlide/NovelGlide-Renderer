import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/wide_content/data/repositories/wide_content_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_entity.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_kind_enum.dart';

import '../../../../../helpers/reader_mocks.dart';

/// `WideContentRepositoryImpl`: what a tap on a shrunk table reaches the app as.
///
/// Techniques: equivalence partitioning (a message that can be read, one that
/// can't), error guessing (a kind this package doesn't know).
void main() {
  late MockBridgeWebViewDataSource dataSource;
  late WideContentRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = WideContentRepositoryImpl(dataSource);
  });

  test('the names of the icons go to the page by the kind of content', () {
    repository.setOpenLabels(formula: '放大方程式', table: '放大表格');

    verify(
      () => dataSource.send(
        const BridgeMessageDto(
          route: 'setWideContentOpenLabels',
          data: <String, String>{'formula': '放大方程式', 'table': '放大表格'},
        ),
      ),
    ).called(1);
  });

  test('a tapped table arrives with its kind and its HTML', () async {
    final Future<WideContentEntity> received =
        repository.onWideContentClick.first;

    dataSource.addMessage('wideContentClick', <String, dynamic>{
      'kind': 'table',
      'markup': '<table></table>',
    });

    expect(
      await received,
      const WideContentEntity(
        kind: WideContentKindEnum.table,
        markup: '<table></table>',
      ),
    );
  });

  test('a message that cannot be read is dropped, and a later one still '
      'arrives', () async {
    final List<WideContentEntity> received = <WideContentEntity>[];
    final StreamSubscription<WideContentEntity> subscription = repository
        .onWideContentClick
        .listen(received.add);

    dataSource
      ..addMessage('wideContentClick', <String, dynamic>{
        'kind': 'map',
        'markup': '<p></p>',
      })
      ..addMessage('wideContentClick', <String, dynamic>{'kind': 'table'})
      ..addMessage('wideContentClick', <String, dynamic>{
        'kind': 'table',
        'markup': '<table>1</table>',
      });
    await pumpEventQueue();

    expect(received, const <WideContentEntity>[
      WideContentEntity(
        kind: WideContentKindEnum.table,
        markup: '<table>1</table>',
      ),
    ]);
    await subscription.cancel();
  });

  test('the stream ends when the reader closes', () async {
    final Future<void> ended = expectLater(
      repository.onWideContentClick,
      emitsDone,
    );

    await dataSource.closeReader();

    await ended;
  });
}
