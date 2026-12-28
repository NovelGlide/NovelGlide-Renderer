import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/repositories/web_server_repository.dart';

// `WebServerRepository` exposes no Stream or Listenable member, so a plain
// `Mock` is enough.
class MockWebServerRepository extends Mock implements WebServerRepository {}
