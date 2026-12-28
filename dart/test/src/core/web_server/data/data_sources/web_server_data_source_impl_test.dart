import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/web_server/data/data_sources/web_server_data_source_impl.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_address_enum.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_response_entity.dart';
import 'package:shelf/shelf.dart';
import 'package:shelf/shelf_io.dart' as shelf_io;

import '../../../../../helpers/log_capture.dart';

/// `handlerOf` is the whole translation between shelf and the app's route
/// table, so it is driven with shelf `Request`s directly. `start` and `stop`
/// bind a real socket, on a port the system picks rather than the fixed one
/// the server names.
void main() {
  Request requestOf(String url) => Request('GET', Uri.parse(url));

  group('WebServerDataSourceImpl.handlerOf', () {
    test('hands the route the URL query, percent-decoded', () async {
      WebServerRequestEntity? received;
      final Handler handler = WebServerDataSourceImpl.buildHandlerOf(<
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{
        'token/entry': (WebServerRequestEntity request) async {
          received = request;
          return const WebServerResponseEntity(body: 'ok');
        },
      });

      await handler(
        requestOf('http://localhost/token/entry?name=OEBPS%2F%E7%AB%A0.xhtml'),
      );

      expect(
        received,
        const WebServerRequestEntity(
          queryParameters: <String, String>{'name': 'OEBPS/章.xhtml'},
        ),
      );
    });

    test('matches the route by path alone, so a query never changes which '
        'route answers', () async {
      final Handler handler = WebServerDataSourceImpl.buildHandlerOf(<
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{
        'token/entries': (WebServerRequestEntity _) async =>
            const WebServerResponseEntity(body: 'listing'),
      });

      final Response response = await handler(
        requestOf('http://localhost/token/entries?x=1'),
      );

      expect(response.statusCode, HttpStatus.ok);
      expect(await response.readAsString(), 'listing');
    });

    test(
      'answers a served response with 200, its body and its headers',
      () async {
        final Handler handler = WebServerDataSourceImpl.buildHandlerOf(<
          String,
          Future<WebServerResponseEntity> Function(WebServerRequestEntity)
        >{
          'a': (WebServerRequestEntity _) async =>
              const WebServerResponseEntity(
                body: 'hello',
                headers: <String, Object>{
                  HttpHeaders.contentTypeHeader: 'text/plain; charset=utf-8',
                },
              ),
        });

        final Response response = await handler(
          requestOf('http://localhost/a'),
        );

        expect(response.statusCode, HttpStatus.ok);
        expect(
          response.headers[HttpHeaders.contentTypeHeader],
          'text/plain; charset=utf-8',
        );
        expect(await response.readAsString(), 'hello');
      },
    );

    test('answers a refused response with its own status and body', () async {
      final Handler handler = WebServerDataSourceImpl.buildHandlerOf(<
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{
        'a': (WebServerRequestEntity _) async =>
            const WebServerResponseEntity.failed(
              status: HttpStatus.unprocessableEntity,
              body: '{"cause":"damaged"}',
            ),
      });

      final Response response = await handler(requestOf('http://localhost/a'));

      expect(response.statusCode, HttpStatus.unprocessableEntity);
      expect(await response.readAsString(), '{"cause":"damaged"}');
    });

    test('answers 404 for a path no route has', () async {
      final Handler handler = WebServerDataSourceImpl.buildHandlerOf(<
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{
        'token/index.html': (WebServerRequestEntity _) async =>
            const WebServerResponseEntity(body: 'page'),
      });

      final Response response = await handler(
        requestOf('http://localhost/index.html'),
      );

      expect(response.statusCode, HttpStatus.notFound);
    });
  });

  group('WebServerDataSourceImpl.start / stop', () {
    late LogCapture logs;
    late HttpClient client;

    setUp(() {
      logs = LogCapture()..start();
      client = HttpClient();
    });

    tearDown(() {
      client.close(force: true);
      logs.stop();
    });

    const WebServerAddressEnum server = WebServerAddressEnum.reader;

    /// A server whose every bind lands on a port the system picks, recording
    /// in [binds] the address and port it was asked for and the port it got.
    WebServerDataSourceImpl createServerBindingAnyPort(
      List<_ShelfIoBind> binds,
    ) {
      return WebServerDataSourceImpl(
        serve: (Handler handler, Object address, int port) async {
          final HttpServer bound = await shelf_io.serve(handler, address, 0);
          binds.add(
            _ShelfIoBind(address: address, port: port, boundPort: bound.port),
          );
          return bound;
        },
      );
    }

    Future<HttpClientResponse> get(int port, String path) async {
      return (await client.get(server.host, port, path)).close();
    }

    test('start binds where the server is named and answers by the '
        'routes', () async {
      final List<_ShelfIoBind> binds = <_ShelfIoBind>[];
      final WebServerDataSourceImpl source = createServerBindingAnyPort(binds);

      await source.start(server, <
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{
        'a': (WebServerRequestEntity _) async =>
            const WebServerResponseEntity(body: 'hello'),
      });
      addTearDown(() => source.stop(server));

      final _ShelfIoBind bind = binds.single;
      expect(bind.address, server.host);
      expect(bind.port, server.port);
      final HttpClientResponse response = await get(bind.boundPort, '/a');
      expect(response.statusCode, HttpStatus.ok);
      expect(await utf8.decodeStream(response), 'hello');
      expect(
        logs.containsInfo('Shelf io: Server started on port 8080.'),
        isTrue,
      );
    });

    test('stop closes the server once, and a second stop finds nothing to '
        'close', () async {
      final List<_ShelfIoBind> binds = <_ShelfIoBind>[];
      final WebServerDataSourceImpl source = createServerBindingAnyPort(binds);
      await source.start(
        server,
        <
          String,
          Future<WebServerResponseEntity> Function(WebServerRequestEntity)
        >{},
      );

      await source.stop(server);
      await source.stop(server);

      await expectLater(
        get(binds.single.boundPort, '/a'),
        throwsA(isA<SocketException>()),
      );
      expect(
        logs.messages.where(
          (String message) =>
              message == 'Shelf io: Server on port 8080 stopped.',
        ),
        hasLength(1),
      );
    });
  });

  group('WebServerDataSourceImpl.restart', () {
    const WebServerAddressEnum server = WebServerAddressEnum.reader;
    late LogCapture logs;
    late HttpClient client;
    late List<HttpServer> binds;
    late WebServerDataSourceImpl source;

    setUp(() {
      logs = LogCapture()..start();
      client = HttpClient();
      binds = <HttpServer>[];
      // The first bind gets a port the system picks, and later ones that same
      // port, as the fixed one the server names would.
      int boundPort = 0;
      source = WebServerDataSourceImpl(
        serve: (Handler handler, Object address, int _) async {
          final HttpServer bound = await shelf_io.serve(
            handler,
            address,
            boundPort,
          );
          boundPort = bound.port;
          binds.add(bound);
          return bound;
        },
      );
    });

    tearDown(() async {
      client.close(force: true);
      await source.stop(server);
      logs.stop();
    });

    Future<int> startAnswering() async {
      await source.start(server, <
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{
        'token/a': (WebServerRequestEntity _) async =>
            const WebServerResponseEntity(body: 'hello'),
      });
      return binds.single.port;
    }

    Future<String> get(int port) async {
      final HttpClientRequest request = await client.get(
        server.host,
        port,
        '/token/a',
      );
      return utf8.decodeStream(await request.close());
    }

    test('answers by the same routes on the same port after its socket was '
        'taken away', () async {
      final int port = await startAnswering();
      await binds.single.close(force: true);
      await expectLater(get(port), throwsA(isA<SocketException>()));

      await source.restart(server);

      expect(await get(port), 'hello');
    });

    test('binds a server that still answers again', () async {
      final int port = await startAnswering();
      expect(await get(port), 'hello');

      await source.restart(server);

      expect(binds, hasLength(2));
      expect(await get(port), 'hello');
    });

    test('lets a request already being answered finish', () async {
      final Completer<void> asked = Completer<void>();
      final Completer<WebServerResponseEntity> answer =
          Completer<WebServerResponseEntity>();
      await source.start(server, <
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >{
        'token/a': (WebServerRequestEntity _) {
          asked.complete();
          return answer.future;
        },
      });
      final Future<String> body = get(binds.single.port);
      await asked.future;

      await source.restart(server);
      answer.complete(const WebServerResponseEntity(body: 'late'));

      expect(await body, 'late');
    });

    test('binds nothing for a server that never started or has '
        'stopped', () async {
      await source.restart(server);
      expect(binds, isEmpty);

      await startAnswering();
      await source.stop(server);
      await source.restart(server);

      expect(binds, hasLength(1));
    });
  });

  group('WebServerResponseEntity', () {
    // Built from parameters: a const call is folded at compile time, so its
    // constructor never runs and two equal constants are identical before
    // `props` is read; a const failure below 400 fails to compile instead.
    WebServerResponseEntity buildServedWith(
      Object body, [
      Map<String, Object>? headers,
    ]) => WebServerResponseEntity(body: body, headers: headers);
    WebServerResponseEntity buildFailedWith(int status, [Object body = '']) =>
        WebServerResponseEntity.failed(status: status, body: body);

    test('a served response is 200', () {
      expect(buildServedWith('').status, HttpStatus.ok);
    });

    test('a refused response below 400 is a programming error', () {
      expect(
        () => buildFailedWith(HttpStatus.badRequest - 1),
        throwsA(isA<AssertionError>()),
      );
    });

    test('a refused response may be 400 itself', () {
      expect(
        buildFailedWith(HttpStatus.badRequest).status,
        HttpStatus.badRequest,
      );
    });

    test('two responses are equal when status, body and headers are', () {
      expect(
        buildServedWith('a', <String, Object>{'h': 'v'}),
        buildServedWith('a', <String, Object>{'h': 'v'}),
      );
      expect(buildServedWith('a'), isNot(buildServedWith('b')));
      expect(
        buildServedWith('a'),
        isNot(buildServedWith('a', <String, Object>{'h': 'v'})),
      );
      expect(
        buildFailedWith(HttpStatus.badRequest, 'a'),
        isNot(buildFailedWith(HttpStatus.notFound, 'a')),
      );
    });
  });
}

/// One bind a [WebServerDataSourceImpl] asked for, and the port it got. The port is
/// read while the server is bound: a closed `HttpServer` has none.
class _ShelfIoBind {
  const _ShelfIoBind({
    required this.address,
    required this.port,
    required this.boundPort,
  });

  final Object address;
  final int port;
  final int boundPort;
}
