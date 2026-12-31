import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/page_number/data/repositories/page_number_repository_impl.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  test('the fontSize setter sends the size as it is', () {
    final MockBridgeWebViewDataSource dataSource =
        MockBridgeWebViewDataSource();

    PageNumberRepositoryImpl(dataSource).fontSize = 15.6;

    verify(
      () => dataSource.send(
        const BridgeMessageDto(route: 'setPageNumberFontSize', data: 15.6),
      ),
    ).called(1);
  });
}
