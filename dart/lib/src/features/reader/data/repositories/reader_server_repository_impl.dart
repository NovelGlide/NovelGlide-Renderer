import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/services.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_address_enum.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_request_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/entities/web_server_response_entity.dart';
import 'package:novel_glide_renderer/src/core/web_server/domain/repositories/web_server_repository.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_book_entry_data_source.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_reading_archive_data_source.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_transfer_objects/reader_chapter_load_failure_dto.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_book_entry_read_exception.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_book_entry_unavailable_exception.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/repositories/reader_server_repository.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_word_list_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';

class ReaderServerRepositoryImpl implements ReaderServerRepository {
  ReaderServerRepositoryImpl(
    this._webServerRepository,
    this._entryDataSource,
    this._readingArchiveDataSource,
  );

  final WebServerRepository _webServerRepository;
  final ReaderBookEntryDataSource _entryDataSource;
  final ReaderReadingArchiveDataSource _readingArchiveDataSource;

  /// Where the renderer bundle sits in the asset bundle: this package's
  /// `renderer/` folder, under the key an app's bundle gives a package asset.
  static const String _assetPrefix = 'packages/novel_glide_renderer/renderer';

  /// The query key the `entry` route takes a file's ZIP name under — the
  /// renderer's `FoliateBookEntryLoader` builds its URLs with the same key.
  static const String _entryNameQueryKey = 'name';

  static const Map<String, Object> _jsonHeaders = <String, Object>{
    HttpHeaders.contentTypeHeader: 'application/json; charset=utf-8',
  };

  /// The kuromoji dictionary files (gzipped) the Japanese reading file and each
  /// Chinese word list hold. Served same-origin to the WebView, whose reading-aid tokenizer
  /// fetches them by these names (`connect-src 'self'`).
  static const List<String> _readingAidDictFiles = <String>[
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

  /// The name the page asks for the reading file of each Chinese notation
  /// under. The files are the app's, not the bundle's.
  static const Map<ReadingAidNotationEnum, String>
  _zhReadingFileNameByNotation = <ReadingAidNotationEnum, String>{
    ReadingAidNotationEnum.taiwanZhuyin: 'taiwan-zhuyin.json',
    ReadingAidNotationEnum.hanyuPinyin: 'hanyu-pinyin.json',
  };

  /// Where the app keeps the reading files it has; a notation without one has
  /// no entry.
  final Map<ReadingAidNotationEnum, String> _readingFilePathByNotation =
      <ReadingAidNotationEnum, String>{};

  /// Where the app keeps the Chinese word lists it has.
  final Map<ReadingAidWordListEnum, String> _filePathByWordList =
      <ReadingAidWordListEnum, String>{};

  @override
  void setReadingFile(ReadingAidNotationEnum notation, String filePath) {
    _readingFilePathByNotation[notation] = filePath;
  }

  @override
  void setWordListFile(ReadingAidWordListEnum wordList, String filePath) {
    _filePathByWordList[wordList] = filePath;
  }

  /// MathJax's font files under `renderer/formula/fonts/`, for the symbols the
  /// formula worker holds no glyphs of. It loads each the first time a formula
  /// needs it. The names `src/app/formula-font-files.json` lists.
  static const List<String> _formulaFontFiles = <String>[
    'accents-b-i.js',
    'accents.js',
    'arrows.js',
    'calligraphic.js',
    'cyrillic.js',
    'double-struck.js',
    'fraktur.js',
    'greek-ss.js',
    'greek.js',
    'latin-b.js',
    'latin-bi.js',
    'latin-i.js',
    'latin.js',
    'marrows.js',
    'math.js',
    'monospace-l.js',
    'monospace.js',
    'mshapes.js',
    'sans-serif-b.js',
    'sans-serif-bi.js',
    'sans-serif-i.js',
    'sans-serif-r.js',
    'sans-serif.js',
    'script.js',
    'shapes.js',
    'symbols-b-i.js',
    'symbols.js',
    'variants.js',
  ];

  @override
  Future<Uri> start(String bookPath) async {
    await _entryDataSource.start(bookPath);

    // Per-session capability token. Loopback cannot distinguish our WebView
    // from any other on-device app (every request originates from 127.0.0.1),
    // so this crypto-random path prefix is the access control: only a request
    // that already knows it — our WebView, which loads the tokenized URL —
    // matches a route; an unprefixed probe from another app (Chrome, a
    // malicious app) falls through to the server's 404. Fresh per book open;
    // never logged. This also protects the book's entries for the whole
    // session, not just during load.
    final Random rng = Random.secure();
    final String token = List<int>.generate(
      16,
      (_) => rng.nextInt(256),
    ).map((int b) => b.toRadixString(16).padLeft(2, '0')).join();

    // Every route lives under the token prefix. The renderer's relative
    // fetches (index.js / main.css / entries / entry / dict/* / formula/*)
    // inherit the prefix from the page URL automatically, so the renderer stays
    // token-unaware.
    final Map<
      String,
      Future<WebServerResponseEntity> Function(WebServerRequestEntity)
    >
    routes =
        <
          String,
          Future<WebServerResponseEntity> Function(WebServerRequestEntity)
        >{
          '$token/index.html': _sendIndexHtml,
          '$token/index.js': (_) => _sendScript('index.js'),
          '$token/formula/worker.js': (_) => _sendScript('formula/worker.js'),
          '$token/main.css': _sendMainCss,
          '$token/entries': _sendEntrySizes,
          '$token/entry': _sendEntry,
        };

    // Chinese reading files (`<token>/dict/<notation>.json`).
    _zhReadingFileNameByNotation.forEach((
      ReadingAidNotationEnum notation,
      String fileName,
    ) {
      routes['$token/dict/$fileName'] = (WebServerRequestEntity _) =>
          _sendZhReadingFile(notation);
    });

    // Reading-aid tokenizer dictionary routes: Japanese in `<token>/dict/`, a
    // Chinese word list in the folder of its script (`<token>/dict/hant/`).
    for (final String fileName in _readingAidDictFiles) {
      routes['$token/dict/$fileName'] = (WebServerRequestEntity _) =>
          _sendReadingAidDict(
            _readingFilePathByNotation[ReadingAidNotationEnum.furigana],
            fileName,
          );
      for (final ReadingAidWordListEnum wordList
          in ReadingAidWordListEnum.values) {
        final String folder = const ReadingAidWordListConverter().toJson(
          wordList,
        );
        routes['$token/dict/$folder/$fileName'] = (WebServerRequestEntity _) =>
            _sendReadingAidDict(_filePathByWordList[wordList], fileName);
      }
    }

    // The formula worker's font files (`<token>/formula/fonts/<name>.js`).
    for (final String fileName in _formulaFontFiles) {
      routes['$token/formula/fonts/$fileName'] = (WebServerRequestEntity _) =>
          _sendScript('formula/fonts/$fileName');
    }

    await _webServerRepository.start(WebServerAddressEnum.reader, routes);

    return WebServerAddressEnum.reader.uri.replace(path: '/$token/index.html');
  }

  /// Send the reading file of the Chinese [notation] as it is stored, gzipped:
  /// the WebView unpacks it.
  Future<WebServerResponseEntity> _sendZhReadingFile(
    ReadingAidNotationEnum notation,
  ) {
    return _answerReadingFileRead(
      _readingFilePathByNotation[notation],
      (String filePath) => File(filePath).readAsBytes(),
      const <String, Object>{
        ..._jsonHeaders,
        HttpHeaders.contentEncodingHeader: 'gzip',
      },
    );
  }

  /// Send the dictionary file [fileName] out of the archive at [archivePath], the
  /// Japanese reading file or a Chinese word list, still gzipped: the tokenizer
  /// unpacks it itself.
  Future<WebServerResponseEntity> _sendReadingAidDict(
    String? archivePath,
    String fileName,
  ) {
    return _answerReadingFileRead(
      archivePath,
      (String filePath) =>
          _readingArchiveDataSource.readFile(filePath, fileName),
      const <String, Object>{HttpHeaders.contentTypeHeader: 'application/gzip'},
    );
  }

  /// What [read] gives of the file at [filePath], sent with [headers]. Not found
  /// when the app has given no file (null), or when it cannot be read.
  Future<WebServerResponseEntity> _answerReadingFileRead(
    String? filePath,
    Future<Uint8List?> Function(String filePath) read,
    Map<String, Object> headers,
  ) async {
    const WebServerResponseEntity notFound = WebServerResponseEntity.failed(
      status: HttpStatus.notFound,
      body: '',
    );
    if (filePath == null) {
      return notFound;
    }
    try {
      final Uint8List? bytes = await read(filePath);
      return bytes == null
          ? notFound
          : WebServerResponseEntity(body: bytes, headers: headers);
    } on FileSystemException catch (error, stackTrace) {
      _warnOfReadingFile(error, stackTrace);
    } on FormatException catch (error, stackTrace) {
      _warnOfReadingFile(error, stackTrace);
    }
    return notFound;
  }

  static void _warnOfReadingFile(Exception error, StackTrace stackTrace) {
    LogSystem.warning(
      'Reader: a reading file could not be read',
      error: error,
      stackTrace: stackTrace,
    );
  }

  /// Send the content of the index.html file.
  Future<WebServerResponseEntity> _sendIndexHtml(
    WebServerRequestEntity request,
  ) async {
    return WebServerResponseEntity(
      body: await rootBundle.loadString('$_assetPrefix/index.html'),
      headers: const <String, Object>{
        HttpHeaders.contentTypeHeader: 'text/html; charset=utf-8',
      },
    );
  }

  /// Send the script at [path] in the renderer bundle.
  Future<WebServerResponseEntity> _sendScript(String path) async {
    return WebServerResponseEntity(
      body: await rootBundle.loadString('$_assetPrefix/$path'),
      headers: const <String, Object>{
        HttpHeaders.contentTypeHeader: 'text/javascript; charset=utf-8',
      },
    );
  }

  /// Send the content of the main.css file.
  Future<WebServerResponseEntity> _sendMainCss(
    WebServerRequestEntity request,
  ) async {
    return WebServerResponseEntity(
      body: await rootBundle.loadString('$_assetPrefix/main.css'),
      headers: const <String, Object>{
        HttpHeaders.contentTypeHeader: 'text/css; charset=utf-8',
      },
    );
  }

  /// Send the files the book keeps, by their ZIP names, with the size the ZIP
  /// directory declares for each, as one JSON object. The renderer answers
  /// foliate's synchronous size queries from it; a file it does not list is
  /// still served by the `entry` route.
  Future<WebServerResponseEntity> _sendEntrySizes(
    WebServerRequestEntity request,
  ) {
    return _answerEntryRead(
      () async => WebServerResponseEntity(
        body: jsonEncode(await _entryDataSource.readEntrySizes()),
        headers: _jsonHeaders,
      ),
    );
  }

  /// Send the bytes of the one book file the query names. Only a name the
  /// book's ZIP holds is served; nothing else is looked up, so no name can
  /// reach a path on the device.
  Future<WebServerResponseEntity> _sendEntry(
    WebServerRequestEntity request,
  ) async {
    final String? name = request.queryParameters[_entryNameQueryKey];
    if (name == null) {
      return const WebServerResponseEntity.failed(
        status: HttpStatus.badRequest,
        body: '',
      );
    }
    return _answerEntryRead(() async {
      final Uint8List? bytes = await _entryDataSource.readEntry(name);
      if (bytes == null) {
        return const WebServerResponseEntity.failed(
          status: HttpStatus.notFound,
          body: '',
        );
      }
      return WebServerResponseEntity(
        body: bytes,
        headers: const <String, Object>{
          HttpHeaders.contentTypeHeader: 'application/octet-stream',
        },
      );
    });
  }

  /// [read]'s response, or the refusal that says why the book could not
  /// answer it.
  ///
  /// The route answers every failure itself: thrown, it would reach shelf,
  /// which prints the request URL — the entry name, which can carry words
  /// from the book — to the device log.
  Future<WebServerResponseEntity> _answerEntryRead(
    Future<WebServerResponseEntity> Function() read,
  ) async {
    try {
      return await read();
    } on ReaderBookEntryReadException catch (error, stackTrace) {
      return _refuseEntry(error, stackTrace);
    } on ReaderBookEntryUnavailableException {
      // The reader closed with this request in flight, or the worker failed
      // and has already logged it. The WebView gets a refusal it treats as a
      // failed load, and nothing is logged twice.
      return const WebServerResponseEntity.failed(
        status: HttpStatus.serviceUnavailable,
        body: '',
      );
    }
  }

  /// The refusal of an entry the book could not give, carrying [error]'s
  /// cause for the renderer, which hands it back unchanged when the entry was
  /// a chapter's. Logged as a warning: a book that fails to read is a fault of
  /// the file, not of the reader. [error]'s message is fixed text, never the
  /// entry's name.
  WebServerResponseEntity _refuseEntry(
    ReaderBookEntryReadException error,
    StackTrace stackTrace,
  ) {
    LogSystem.warning(
      'Reader: a book entry could not be read',
      error: error,
      stackTrace: stackTrace,
    );
    return WebServerResponseEntity.failed(
      status: HttpStatus.unprocessableEntity,
      body: jsonEncode(
        ReaderChapterLoadFailureDto(cause: error.cause).toJson(),
      ),
      headers: _jsonHeaders,
    );
  }

  @override
  Future<void> stop() async {
    await _webServerRepository.stop(WebServerAddressEnum.reader);
    await _entryDataSource.stop();
    _readingFilePathByNotation.clear();
    _filePathByWordList.clear();
  }
}
