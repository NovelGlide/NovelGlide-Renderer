import 'dart:async';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/web_server/data/repositories/web_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_address_enum.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_response_entity.dart';

import '../../../../../helpers/log_capture.dart';
import '../../../../../helpers/web_server_mocks.dart';

/// Which moments of the app's life bind the servers again: iOS can take a
/// suspended app's listening socket away without a word.
void main() {
  const WebServerAddressEnum server = WebServerAddressEnum.reader;
  const Map<
    String,
    Future<WebServerResponseEntity> Function(WebServerRequestEntity)
  >
  routes =
      <
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{};

  late LogCapture logs;
  late MockWebServerDataSource source;
  late WebServerRepositoryImpl repository;

  setUp(() {
    logs = LogCapture()..start();
    source = MockWebServerDataSource();
    when(() => source.start(server, routes)).thenAnswer((_) async {});
    when(() => source.restart(server)).thenAnswer((_) async {});
    when(() => source.stop(server)).thenAnswer((_) async {});
  });

  tearDown(() => logs.stop());

  void moveApp(WidgetTester tester, List<AppLifecycleState> states) {
    states.forEach(tester.binding.handleAppLifecycleStateChanged);
  }

  void sendToBackground(WidgetTester tester) {
    moveApp(tester, <AppLifecycleState>[
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
    ]);
  }

  void bringBack(WidgetTester tester) {
    moveApp(tester, <AppLifecycleState>[
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]);
  }

  /// The listener reads the app's state as it is built, so the app is brought
  /// to the foreground first.
  void createRepository(WidgetTester tester) {
    moveApp(tester, <AppLifecycleState>[AppLifecycleState.resumed]);
    repository = WebServerRepositoryImpl(source);
  }

  testWidgets('binds a running server again when the app comes back, not on '
      'the way to the background', (WidgetTester tester) async {
    createRepository(tester);
    await repository.start(server, routes);

    sendToBackground(tester);
    await tester.pump();
    verifyNever(() => source.restart(server));

    bringBack(tester);
    await tester.pump();
    verify(() => source.restart(server)).called(1);
  });

  testWidgets('leaves the server alone when the app was only covered', (
    WidgetTester tester,
  ) async {
    createRepository(tester);
    await repository.start(server, routes);

    moveApp(tester, <AppLifecycleState>[
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]);
    await tester.pump();

    verifyNever(() => source.restart(server));
  });

  testWidgets('binds nothing again once the server has stopped', (
    WidgetTester tester,
  ) async {
    createRepository(tester);
    await repository.start(server, routes);
    await repository.stop(server);

    sendToBackground(tester);
    bringBack(tester);
    await tester.pump();

    verifyNever(() => source.restart(server));
  });

  testWidgets('a stop waits for the restart under way, so the server is not '
      'left running', (WidgetTester tester) async {
    final Completer<void> restart = Completer<void>();
    when(() => source.restart(server)).thenAnswer((_) => restart.future);
    createRepository(tester);
    await repository.start(server, routes);
    sendToBackground(tester);
    bringBack(tester);
    await tester.pump();

    final Future<void> stop = repository.stop(server);
    await tester.pump();
    verifyNever(() => source.stop(server));

    restart.complete();
    await stop;
    verify(() => source.stop(server)).called(1);
  });

  testWidgets('a port that cannot be bound is reported and tried again the '
      'next time', (WidgetTester tester) async {
    when(
      () => source.restart(server),
    ).thenAnswer((_) async => throw const SocketException('in use'));
    createRepository(tester);
    await repository.start(server, routes);

    sendToBackground(tester);
    bringBack(tester);
    await tester.pump();
    sendToBackground(tester);
    bringBack(tester);
    await tester.pump();

    verify(() => source.restart(server)).called(2);
    expect(
      logs.messages.where(
        (String message) => message.contains('could not be bound again'),
      ),
      hasLength(2),
    );
  });
}
