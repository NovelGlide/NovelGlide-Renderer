import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/formula/data/repositories/formula_repository_impl.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  test('the errorText setter sends the text as it is', () {
    final MockBridgeWebViewDataSource dataSource =
        MockBridgeWebViewDataSource();

    FormulaRepositoryImpl(dataSource).errorText = '無法顯示方程式';

    verify(
      () => dataSource.send(
        const BridgeMessageDto(route: 'setFormulaErrorText', data: '無法顯示方程式'),
      ),
    ).called(1);
  });
}
