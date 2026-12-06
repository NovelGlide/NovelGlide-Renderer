import 'dart:async';
import 'package:flutter/material.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/web_server/data/data_sources/web_server_data_source.dart';
import 'package:novel_glide_renderer/src/web_server/domain/entities/app_local_web_server.dart';
import 'package:novel_glide_renderer/src/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/web_server/domain/entities/web_server_response_entity.dart';
import 'package:novel_glide_renderer/src/web_server/domain/repositories/web_server_repository.dart';

class WebServerRepositoryImpl implements WebServerRepository {
  factory WebServerRepositoryImpl(WebServerDataSource serverDataSource) {
    final WebServerRepositoryImpl instance = WebServerRepositoryImpl._(
      serverDataSource,
    );

    instance._lifecycleListener = AppLifecycleListener(
      onDetach: () => instance._onDetach(),
    );

    return instance;
  }

  WebServerRepositoryImpl._(this._serverDataSource);

  final WebServerDataSource _serverDataSource;
  final Set<AppLocalWebServer> _ports = <AppLocalWebServer>{};
  late final AppLifecycleListener _lifecycleListener;

  @override
  Future<void> start(
    AppLocalWebServer server,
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
  Future<void> stop(AppLocalWebServer server) async {
    if (_ports.contains(server)) {
      _ports.remove(server);
      await _serverDataSource.stop(server);
    }
  }

  Future<void> _onDetach() async {
    for (final AppLocalWebServer port in _ports) {
      await _serverDataSource.stop(port);
    }
    _lifecycleListener.dispose();
  }
}
