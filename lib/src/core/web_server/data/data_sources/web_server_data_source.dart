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

  /// Binds [server] again on the same port with the same routes; does nothing
  /// when it isn't running. Requests already being answered are finished.
  Future<void> restart(WebServerAddressEnum server);

  Future<void> stop(WebServerAddressEnum server);
}
