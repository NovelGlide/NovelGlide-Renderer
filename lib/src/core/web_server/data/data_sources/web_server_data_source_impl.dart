import 'dart:io';
import 'package:log_system/log_system.dart';
import 'package:meta/meta.dart';
import 'package:novel_glide_renderer/src/core/web_server/data/data_sources/web_server_data_source.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_address_enum.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_response_entity.dart';
import 'package:shelf/shelf.dart';
import 'package:shelf/shelf_io.dart' as shelf_io;

class WebServerDataSourceImpl implements WebServerDataSource {
  /// [serve] binds the server: a test binds a port of its own choosing, since
  /// every [WebServerAddressEnum] names a fixed one the machine may already
  /// hold.
  WebServerDataSourceImpl({
    @visibleForTesting
    Future<HttpServer> Function(Handler handler, Object address, int port)
        serve =
        shelf_io.serve,
  }) : _serve = serve;

  final Future<HttpServer> Function(Handler handler, Object address, int port)
  _serve;

  final Map<WebServerAddressEnum, HttpServer> _servers =
      <WebServerAddressEnum, HttpServer>{};

  /// What each running server answers with, kept for [restart].
  final Map<WebServerAddressEnum, Handler> _handlers =
      <WebServerAddressEnum, Handler>{};

  /// Serves [routes] with no request logging: a request URL can carry a name
  /// from inside a user's book in its query, and shelf's `logRequests` prints
  /// every URL whole.
  @override
  Future<void> start(
    WebServerAddressEnum server,
    Map<
      String,
      Future<WebServerResponseEntity> Function(WebServerRequestEntity request)
    >
    routes,
  ) async {
    final Handler handler = buildHandlerOf(routes);
    _servers[server] = await _serve(handler, server.host, server.port);
    _handlers[server] = handler;
    LogSystem.info('Shelf io: Server started on port ${server.port}.');
  }

  /// The shelf handler that answers a request by [routes], keyed by the URL
  /// path without its leading slash, or with 404 when no route has its path.
  @visibleForTesting
  static Handler buildHandlerOf(
    Map<
      String,
      Future<WebServerResponseEntity> Function(WebServerRequestEntity request)
    >
    routes,
  ) {
    return (Request request) async {
      final Future<WebServerResponseEntity> Function(WebServerRequestEntity)?
      route = routes[request.url.path];
      if (route == null) {
        return Response.notFound('Not Found');
      }
      final WebServerResponseEntity response = await route(
        WebServerRequestEntity(queryParameters: request.url.queryParameters),
      );
      return Response(
        response.status,
        body: response.body,
        headers: response.headers,
      );
    };
  }

  @override
  Future<void> restart(WebServerAddressEnum server) async {
    final Handler? handler = _handlers[server];
    if (handler == null) {
      return;
    }
    await _servers.remove(server)?.close();
    _servers[server] = await _serve(handler, server.host, server.port);
    LogSystem.info('Shelf io: Server restarted on port ${server.port}.');
  }

  @override
  Future<void> stop(WebServerAddressEnum server) async {
    _handlers.remove(server);
    if (_servers.containsKey(server)) {
      await _servers[server]?.close();
      _servers.remove(server);
      LogSystem.info('Shelf io: Server on port ${server.port} stopped.');
    }
  }
}
