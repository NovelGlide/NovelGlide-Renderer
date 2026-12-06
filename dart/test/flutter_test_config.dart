import 'dart:async';

import 'package:test_toolkit/test_toolkit.dart';

Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  await prepareTestProcess();
  await testMain();
}
