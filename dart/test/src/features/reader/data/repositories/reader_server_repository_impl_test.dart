import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_address_enum.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_response_entity.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_book_entry_data_source.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_reading_archive_data_source.dart';
import 'package:novel_glide_renderer/src/features/reader/data/repositories/reader_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_book_entry_read_exception.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_book_entry_unavailable_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';

import '../../../../../helpers/web_server_mocks.dart';

class MockReaderBookEntryDataSource extends Mock
    implements ReaderBookEntryDataSource {}

class MockReaderReadingArchiveDataSource extends Mock
    implements ReaderReadingArchiveDataSource {}

const String _bookPath = '/books/test-book-id-001/book.epub';

WebServerRequestEntity _requestFor(String entryName) => WebServerRequestEntity(
  queryParameters: <String, String>{'name': entryName},
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late MockWebServerRepository mockWebServerRepository;
  late MockReaderBookEntryDataSource mockEntryDataSource;
  late MockReaderReadingArchiveDataSource mockArchiveDataSource;
  late ReaderServerRepositoryImpl repository;

  setUp(() {
    mockWebServerRepository = MockWebServerRepository();
    mockEntryDataSource = MockReaderBookEntryDataSource();
    mockArchiveDataSource = MockReaderReadingArchiveDataSource();
    when(() => mockEntryDataSource.start(any())).thenAnswer((_) async {});
    when(() => mockEntryDataSource.stop()).thenAnswer((_) async {});
    repository = ReaderServerRepositoryImpl(
      mockWebServerRepository,
      mockEntryDataSource,
      mockArchiveDataSource,
    );
  });

  setUpAll(() {
    registerFallbackValue(WebServerAddressEnum.reader);
  });

  group('ReaderServerRepositoryImpl', () {
    // ── start ──────────────────────────────────────────────────────────

    group('start', () {
      test(
        'should start the web server and return a token-prefixed URI',
        () async {
          // Arrange: stub start() to capture routes and return normally.
          late Map<
            String,
            Future<WebServerResponseEntity> Function(WebServerRequestEntity)
          >
          capturedRoutes;
          when(() => mockWebServerRepository.start(any(), any())).thenAnswer((
            Invocation invocation,
          ) async {
            capturedRoutes =
                invocation.positionalArguments[1]
                    as Map<
                      String,
                      Future<WebServerResponseEntity> Function(
                        WebServerRequestEntity,
                      )
                    >;
          });

          // Act.
          final Uri uri = await repository.start(_bookPath);

          // Token shape: exactly 32 lowercase hex characters.
          final RegExp tokenPattern = RegExp(r'^[0-9a-f]{32}$');
          final String path = uri.path;
          // Path is `/<token>/index.html` — segment 1 (0-based) is the token.
          final List<String> segments = path
              .split('/')
              .where((String s) => s.isNotEmpty)
              .toList();
          expect(
            segments.length,
            equals(2),
            reason: 'path must be /<token>/index.html',
          );
          final String token = segments[0];
          expect(
            tokenPattern.hasMatch(token),
            isTrue,
            reason: 'token must be 32 lowercase hex chars, got: $token',
          );
          expect(
            segments[1],
            equals('index.html'),
            reason: 'path suffix must be index.html',
          );

          // URI base (scheme + host + port) must match the server's base URI.
          expect(uri.scheme, equals(WebServerAddressEnum.reader.uri.scheme));
          expect(uri.host, equals(WebServerAddressEnum.reader.uri.host));
          expect(uri.port, equals(WebServerAddressEnum.reader.uri.port));

          verify(
            () => mockWebServerRepository.start(
              WebServerAddressEnum.reader,
              any(),
            ),
          ).called(1);

          // Route keys must be consistent with the captured token.
          expect(
            capturedRoutes.containsKey('$token/index.html'),
            isTrue,
            reason: 'routes must contain $token/index.html',
          );
        },
      );

      test('starts the book entry worker on the book\'s file before the server '
          'can answer a request', () async {
        when(
          () => mockWebServerRepository.start(any(), any()),
        ).thenAnswer((_) async {});

        await repository.start(_bookPath);

        verifyInOrder(<void Function()>[
          () => mockEntryDataSource.start(_bookPath),
          () =>
              mockWebServerRepository.start(WebServerAddressEnum.reader, any()),
        ]);
      });

      test('should register exactly the token-prefixed routes', () async {
        // Arrange.
        late Map<
          String,
          Future<WebServerResponseEntity> Function(WebServerRequestEntity)
        >
        capturedRoutes;
        when(() => mockWebServerRepository.start(any(), any())).thenAnswer((
          Invocation invocation,
        ) async {
          capturedRoutes =
              invocation.positionalArguments[1]
                  as Map<
                    String,
                    Future<WebServerResponseEntity> Function(
                      WebServerRequestEntity,
                    )
                  >;
        });

        // Act.
        final Uri returnedUri = await repository.start(_bookPath);

        // Extract the token from the returned URI path.
        final String token =
            returnedUri.pathSegments.first; // first segment = token

        // The 3 renderer assets, the 2 book-entry routes and the formula worker.
        const List<String> coreFiles = <String>[
          'index.html',
          'index.js',
          'main.css',
          'entries',
          'entry',
          'formula/worker.js',
        ];

        // Every font file the worker may ask for: the list its build reads.
        final List<String> formulaFontFiles =
            (jsonDecode(
                      File(
                        '../src/app/formula-font-files.json',
                      ).readAsStringSync(),
                    )
                    as List<dynamic>)
                .cast<String>();

        // The Chinese reading files, routed whether or not the app has them.
        const List<String> readingFiles = <String>[
          'taiwan-zhuyin.json',
          'hanyu-pinyin.json',
        ];

        // The 12 reading-aid dictionary files (must match _readingAidDictFiles).
        const List<String> dictFiles = <String>[
          'base.dat.gz',
          'check.dat.gz',
          'tid.dat.gz',
          'tid_pos.dat.gz',
          'tid_map.dat.gz',
          'cc.dat.gz',
          'unk.dat.gz',
          'unk_pos.dat.gz',
          'unk_map.dat.gz',
          'unk_char.dat.gz',
          'unk_compat.dat.gz',
          'unk_invoke.dat.gz',
        ];

        // Build expected key set.
        final Set<String> expectedKeys = <String>{
          for (final String f in coreFiles) '$token/$f',
          for (final String f in readingFiles) '$token/dict/$f',
          for (final String f in dictFiles) '$token/dict/$f',
          for (final String f in dictFiles) '$token/dict/hant/$f',
          for (final String f in dictFiles) '$token/dict/hans/$f',
          for (final String f in formulaFontFiles) '$token/formula/fonts/$f.js',
        };

        expect(capturedRoutes.keys.toSet(), equals(expectedKeys));

        // Security property: no bare / un-prefixed key may exist.
        for (final String key in capturedRoutes.keys) {
          expect(
            key.startsWith('$token/'),
            isTrue,
            reason: 'all route keys must start with the token prefix',
          );
        }
      });
    });

    // ── route handlers — real bundled assets ─────────────────────────────
    //
    // The routes above are only ever CAPTURED, never invoked — this group
    // actually calls each handler closure, against the real renderer bundle:
    // `flutter_test`'s binding reads `rootBundle` straight off disk, and a
    // package's own tests find its assets under the key an app gives them,
    // `packages/novel_glide_renderer/renderer/` (`npm run build:dart` puts
    // the bundle there).

    group('route handlers', () {
      late Map<
        String,
        Future<WebServerResponseEntity> Function(WebServerRequestEntity)
      >
      capturedRoutes;
      late String token;

      setUp(() async {
        when(() => mockWebServerRepository.start(any(), any())).thenAnswer((
          Invocation invocation,
        ) async {
          capturedRoutes =
              invocation.positionalArguments[1]
                  as Map<
                    String,
                    Future<WebServerResponseEntity> Function(
                      WebServerRequestEntity,
                    )
                  >;
        });
        final Uri uri = await repository.start(_bookPath);
        token = uri.pathSegments.first;
      });

      test('index.html route serves the real bundled HTML with the HTML '
          'content-type', () async {
        final WebServerResponseEntity response =
            await capturedRoutes['$token/index.html']!(
              const WebServerRequestEntity(queryParameters: <String, String>{}),
            );

        expect(response.body, isA<String>());
        expect((response.body as String).isNotEmpty, isTrue);
        expect(
          response.headers,
          containsPair(
            HttpHeaders.contentTypeHeader,
            'text/html; charset=utf-8',
          ),
        );
      });

      for (final String path in const <String>[
        'index.js',
        'formula/worker.js',
        'formula/fonts/greek.js',
      ]) {
        test(
          '$path route serves the real bundled JS with the JS content-type',
          () async {
            final WebServerResponseEntity response =
                await capturedRoutes['$token/$path']!(
                  const WebServerRequestEntity(
                    queryParameters: <String, String>{},
                  ),
                );

            expect(response.body, isA<String>());
            expect((response.body as String).isNotEmpty, isTrue);
            expect(
              response.headers,
              containsPair(
                HttpHeaders.contentTypeHeader,
                'text/javascript; charset=utf-8',
              ),
            );
          },
        );
      }

      test('main.css route serves the real bundled CSS with the CSS '
          'content-type', () async {
        final WebServerResponseEntity response =
            await capturedRoutes['$token/main.css']!(
              const WebServerRequestEntity(queryParameters: <String, String>{}),
            );

        expect(response.body, isA<String>());
        expect((response.body as String).isNotEmpty, isTrue);
        expect(
          response.headers,
          containsPair(
            HttpHeaders.contentTypeHeader,
            'text/css; charset=utf-8',
          ),
        );
      });

      test('entries route serves every file of the book with its declared '
          'size as JSON', () async {
        when(() => mockEntryDataSource.readEntrySizes()).thenAnswer(
          (_) async => <String, int>{'OEBPS/c1.xhtml': 12, 'mimetype': 20},
        );

        final WebServerResponseEntity response =
            await capturedRoutes['$token/entries']!(
              const WebServerRequestEntity(queryParameters: <String, String>{}),
            );

        expect(response.status, HttpStatus.ok);
        expect(jsonDecode(response.body as String), <String, Object?>{
          'OEBPS/c1.xhtml': 12,
          'mimetype': 20,
        });
        expect(
          response.headers,
          containsPair(
            HttpHeaders.contentTypeHeader,
            'application/json; charset=utf-8',
          ),
        );
      });

      test(
        'entry route serves the bytes of the file the query names',
        () async {
          final Uint8List bytes = Uint8List.fromList(<int>[1, 2, 3, 4]);
          when(
            () => mockEntryDataSource.readEntry('OEBPS/第一章.xhtml'),
          ).thenAnswer((_) async => bytes);

          final WebServerResponseEntity response =
              await capturedRoutes['$token/entry']!(
                _requestFor('OEBPS/第一章.xhtml'),
              );

          expect(response.status, HttpStatus.ok);
          expect(response.body, same(bytes));
          expect(
            response.headers,
            containsPair(
              HttpHeaders.contentTypeHeader,
              'application/octet-stream',
            ),
          );
        },
      );

      test(
        'entry route answers 404 for a name the book does not hold',
        () async {
          when(
            () => mockEntryDataSource.readEntry('../../secret'),
          ).thenAnswer((_) async => null);

          final WebServerResponseEntity response =
              await capturedRoutes['$token/entry']!(
                _requestFor('../../secret'),
              );

          expect(response.status, HttpStatus.notFound);
        },
      );

      test(
        'entry route answers 400 without a name, and reads nothing',
        () async {
          final WebServerResponseEntity response =
              await capturedRoutes['$token/entry']!(
                const WebServerRequestEntity(
                  queryParameters: <String, String>{},
                ),
              );

          expect(response.status, HttpStatus.badRequest);
          verifyNever(() => mockEntryDataSource.readEntry(any()));
        },
      );

      // Decision table: each cause the book can raise → 422 carrying the
      // cause the renderer hands back for a chapter.
      for (final (ReaderChapterLoadFailureCauseEnum cause, String wire)
          in <(ReaderChapterLoadFailureCauseEnum, String)>[
            (ReaderChapterLoadFailureCauseEnum.tooLarge, 'tooLarge'),
            (
              ReaderChapterLoadFailureCauseEnum.unsupportedCompression,
              'unsupportedCompression',
            ),
            (ReaderChapterLoadFailureCauseEnum.damaged, 'damaged'),
            (ReaderChapterLoadFailureCauseEnum.unreadable, 'unreadable'),
          ]) {
        test('entry route refuses a $cause read with 422 and '
            'cause "$wire"', () async {
          when(
            () => mockEntryDataSource.readEntry('OEBPS/c1.xhtml'),
          ).thenThrow(ReaderBookEntryReadException(cause));

          final WebServerResponseEntity response =
              await capturedRoutes['$token/entry']!(
                _requestFor('OEBPS/c1.xhtml'),
              );

          expect(response.status, HttpStatus.unprocessableEntity);
          expect(jsonDecode(response.body as String), <String, Object?>{
            'cause': wire,
          });
        });
      }

      test(
        'entries route refuses a book that cannot open with its cause',
        () async {
          when(() => mockEntryDataSource.readEntrySizes()).thenThrow(
            const ReaderBookEntryReadException(
              ReaderChapterLoadFailureCauseEnum.damaged,
            ),
          );

          final WebServerResponseEntity response =
              await capturedRoutes['$token/entries']!(
                const WebServerRequestEntity(
                  queryParameters: <String, String>{},
                ),
              );

          expect(response.status, HttpStatus.unprocessableEntity);
          expect(jsonDecode(response.body as String), <String, Object?>{
            'cause': 'damaged',
          });
        },
      );

      test('a read with no session to answer it is refused with 503, not '
          'thrown into the server', () async {
        when(
          () => mockEntryDataSource.readEntry('OEBPS/c1.xhtml'),
        ).thenThrow(const ReaderBookEntryUnavailableException());

        final WebServerResponseEntity response =
            await capturedRoutes['$token/entry']!(
              _requestFor('OEBPS/c1.xhtml'),
            );

        expect(response.status, HttpStatus.serviceUnavailable);
      });

      group('reading files', () {
        late Directory folder;

        setUp(() async {
          folder = await Directory.systemTemp.createTemp('reading_files');
        });

        tearDown(() => folder.delete(recursive: true));

        Future<WebServerResponseEntity> request(String fileName) =>
            capturedRoutes['$token/dict/$fileName']!(
              const WebServerRequestEntity(queryParameters: <String, String>{}),
            );

        test('a notation the app has no file of is not found', () async {
          for (final String fileName in <String>[
            'taiwan-zhuyin.json',
            'hanyu-pinyin.json',
          ]) {
            expect((await request(fileName)).status, HttpStatus.notFound);
          }
        });

        test('each file is served as stored, for the WebView to unpack, and '
            'only as the notation it was given for', () async {
          final List<int> bytes = gzip.encode(utf8.encode('{"format":1}'));
          final File file = File('${folder.path}/zhuyin.gz');
          await file.writeAsBytes(bytes);

          repository.setReadingFile(
            ReadingAidNotationEnum.taiwanZhuyin,
            file.path,
          );

          final WebServerResponseEntity response = await request(
            'taiwan-zhuyin.json',
          );
          expect(response.status, HttpStatus.ok);
          expect(response.body, bytes);
          expect(response.headers, <String, Object>{
            HttpHeaders.contentTypeHeader: 'application/json; charset=utf-8',
            HttpHeaders.contentEncodingHeader: 'gzip',
          });
          expect(
            (await request('hanyu-pinyin.json')).status,
            HttpStatus.notFound,
          );
        });

        test('a file gone from the disk is not found', () async {
          repository.setReadingFile(
            ReadingAidNotationEnum.hanyuPinyin,
            '${folder.path}/gone.gz',
          );

          expect(
            (await request('hanyu-pinyin.json')).status,
            HttpStatus.notFound,
          );
        });

        test(
          'the files are the open book\'s: closing it forgets them',
          () async {
            final File file = File('${folder.path}/zhuyin.gz');
            await file.writeAsBytes(gzip.encode(<int>[]));
            repository.setReadingFile(
              ReadingAidNotationEnum.taiwanZhuyin,
              file.path,
            );
            when(
              () => mockWebServerRepository.stop(any()),
            ).thenAnswer((_) async {});
            when(() => mockEntryDataSource.stop()).thenAnswer((_) async {});

            await repository.stop();

            expect(
              (await request('taiwan-zhuyin.json')).status,
              HttpStatus.notFound,
            );
          },
        );

        test('each dictionary file comes out of the Japanese archive, still '
            'gzipped for the tokenizer', () async {
          final Uint8List bytes = Uint8List.fromList(<int>[1, 2, 3]);
          when(
            () =>
                mockArchiveDataSource.readFile('/readings/ja.tar', 'cc.dat.gz'),
          ).thenAnswer((_) async => bytes);
          expect((await request('cc.dat.gz')).status, HttpStatus.notFound);

          repository.setReadingFile(
            ReadingAidNotationEnum.furigana,
            '/readings/ja.tar',
          );

          final WebServerResponseEntity response = await request('cc.dat.gz');
          expect(response.status, HttpStatus.ok);
          expect(response.body, bytes);
          expect(response.headers, <String, Object>{
            HttpHeaders.contentTypeHeader: 'application/gzip',
          });
        });

        test('each Chinese word list is served in the folder of its script, '
            'until the book closes', () async {
          final Uint8List bytes = Uint8List.fromList(<int>[1, 2, 3]);
          when(
            () =>
                mockArchiveDataSource.readFile('/words/hant.tar', 'cc.dat.gz'),
          ).thenAnswer((_) async => bytes);
          when(
            () => mockWebServerRepository.stop(any()),
          ).thenAnswer((_) async {});
          when(() => mockEntryDataSource.stop()).thenAnswer((_) async {});

          repository.setWordListFile(
            ReadingAidWordListEnum.traditionalChinese,
            '/words/hant.tar',
          );

          expect((await request('hant/cc.dat.gz')).body, bytes);
          for (final String fileName in <String>[
            'hans/cc.dat.gz',
            'cc.dat.gz',
          ]) {
            expect((await request(fileName)).status, HttpStatus.notFound);
          }

          await repository.stop();

          expect((await request('hant/cc.dat.gz')).status, HttpStatus.notFound);
        });

        test(
          'an archive without the file, or cut short, is not found',
          () async {
            repository.setReadingFile(
              ReadingAidNotationEnum.furigana,
              '/readings/ja.tar',
            );
            when(
              () => mockArchiveDataSource.readFile(any(), 'cc.dat.gz'),
            ).thenAnswer((_) async => null);
            when(
              () => mockArchiveDataSource.readFile(any(), 'base.dat.gz'),
            ).thenThrow(const FormatException());

            expect((await request('cc.dat.gz')).status, HttpStatus.notFound);
            expect((await request('base.dat.gz')).status, HttpStatus.notFound);
          },
        );
      });
    });

    // ── stop ───────────────────────────────────────────────────────────

    group('stop', () {
      test('should stop the web server, then the book entry worker', () async {
        when(
          () => mockWebServerRepository.stop(any()),
        ).thenAnswer((_) async {});

        await repository.stop();

        verifyInOrder(<void Function()>[
          () => mockWebServerRepository.stop(WebServerAddressEnum.reader),
          () => mockEntryDataSource.stop(),
        ]);
      });
    });
  });
}
