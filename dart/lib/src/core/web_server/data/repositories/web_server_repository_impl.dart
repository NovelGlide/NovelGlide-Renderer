import 'dart:async';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/web_server/data/data_sources/web_server_data_source.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_address_enum.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_response_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/repositories/web_server_repository.dart';

class WebServerRepositoryImpl implements WebServerRepository {
  factory WebServerRepositoryImpl(WebServerDataSource serverDataSource) {
    final WebServerRepositoryImpl instance = WebServerRepositoryImpl._(
      serverDataSource,
    );

    instance._lifecycleListener = AppLifecycleListener(
      onShow: () => instance._onShow(),
      onDetach: () => instance._onDetach(),
    );

    return instance;
  }

  WebServerRepositoryImpl._(this._serverDataSource);

  final WebServerDataSource _serverDataSource;
  final Set<WebServerAddressEnum> _ports = <WebServerAddressEnum>{};
  late final AppLifecycleListener _lifecycleListener;

  /// Settles once the latest restart is over, so that a server stopped
  /// meanwhile isn't bound again behind the stop.
  Future<void> _latestRestart = Future<void>.value();

  @override
  Future<void> start(
    WebServerAddressEnum server,
    Map<
      String,
      Future<WebServerResponseEntity> Function(WebServerRequestEntity request)
    >
    routes,
  ) async {
    if (_ports.contains(server)) {
      LogSystem.error('Web servers: Port $server is already in use.');
    } else {
      _ports.add(server);
      await _serverDataSource.start(server, routes);
    }
  }

  @override
  Future<void> stop(WebServerAddressEnum server) async {
    if (_ports.contains(server)) {
      _ports.remove(server);
      await _latestRestart;
      await _serverDataSource.stop(server);
    }
  }

  /// iOS may take a suspended app's listening sockets away without telling
  /// it (Apple TN2277), and every request to the server then fails until it is
  /// bound again. The app can't tell whether that happened, so the servers
  /// are bound again each time it comes back from the background. They aren't
  /// closed on the way there: read-aloud keeps the page running.
  void _onShow() {
    _latestRestart = _latestRestart.then((_) => _restartAll());
  }

  Future<void> _restartAll() async {
    for (final WebServerAddressEnum port in _ports.toList()) {
      try {
        await _serverDataSource.restart(port);
      } on SocketException catch (error, stackTrace) {
        // The port can't be bound right now; the next return to the app tries
        // again.
        LogSystem.error(
          'Web servers: Port $port could not be bound again.',
          error: error,
          stackTrace: stackTrace,
        );
      }
    }
  }

  Future<void> _onDetach() async {
    await _latestRestart;
    for (final WebServerAddressEnum port in _ports) {
      await _serverDataSource.stop(port);
    }
    _lifecycleListener.dispose();
  }
}
