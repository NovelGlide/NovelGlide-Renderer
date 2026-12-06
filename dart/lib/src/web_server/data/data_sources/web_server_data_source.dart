import 'package:novel_glide_renderer/src/web_server/domain/entities/app_local_web_server.dart';
import 'package:novel_glide_renderer/src/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/web_server/domain/entities/web_server_response_entity.dart';

abstract class WebServerDataSource {
  Future<void> start(
    AppLocalWebServer server,
    Map<
      String,
      Future<WebServerResponseEntity> Function(WebServerRequestEntity request)
    >
    routes,
  );

  Future<void> stop(AppLocalWebServer server);
}
