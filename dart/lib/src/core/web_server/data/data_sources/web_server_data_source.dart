import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_address_enum.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_response_entity.dart';

abstract class WebServerDataSource {
  Future<void> start(
    WebServerAddressEnum server,
    Map<
      String,
      Future<WebServerResponseEntity> Function(WebServerRequestEntity request)
    >
    routes,
  );

  Future<void> stop(WebServerAddressEnum server);
}
