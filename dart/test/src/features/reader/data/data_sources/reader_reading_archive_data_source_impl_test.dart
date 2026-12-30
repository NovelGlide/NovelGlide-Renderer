import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_reading_archive_data_source_impl.dart';

void main() {
  late Directory folder;
  late String archivePath;
  final ReaderReadingArchiveDataSourceImpl dataSource =
      ReaderReadingArchiveDataSourceImpl();

  Uint8List buildBytes(int length) => Uint8List.fromList(<int>[
    for (int index = 0; index < length; index += 1) index % 251,
  ]);

  // Sizes on both sides of a whole block, and an empty file.
  final Map<String, Uint8List> bytesByName = <String, Uint8List>{
    'NOTICE.md': buildBytes(0),
    'base.dat.gz': buildBytes(511),
    'cc.dat.gz': buildBytes(512),
    'unk.dat.gz': buildBytes(70000),
  };

  setUp(() async {
    folder = await Directory.systemTemp.createTemp('reading_archive');
    archivePath = '${folder.path}/ja.tar';
    for (final MapEntry<String, Uint8List> file in bytesByName.entries) {
      await File('${folder.path}/${file.key}').writeAsBytes(file.value);
    }
    // The command that packs the published file.
    final ProcessResult packed = await Process.run('tar', <String>[
      '--create',
      '--format=ustar',
      '--file=$archivePath',
      '--directory=${folder.path}',
      ...bytesByName.keys,
    ]);
    expect(packed.exitCode, 0, reason: '${packed.stderr}');
  });

  tearDown(() => folder.delete(recursive: true));

  test('each file comes back as it was packed', () async {
    for (final MapEntry<String, Uint8List> file in bytesByName.entries) {
      expect(
        await dataSource.readFile(archivePath, file.key),
        file.value,
        reason: file.key,
      );
    }
  });

  test('a file the archive does not hold is null', () async {
    expect(await dataSource.readFile(archivePath, 'tid.dat.gz'), isNull);
  });

  test('an empty archive holds nothing', () async {
    await File(archivePath).writeAsBytes(<int>[]);

    expect(await dataSource.readFile(archivePath, 'cc.dat.gz'), isNull);
  });

  test('an archive cut short in the file, or in a header, throws', () async {
    final Uint8List whole = await File(archivePath).readAsBytes();
    for (final int length in <int>[100, 10000]) {
      await File(archivePath).writeAsBytes(whole.sublist(0, length));
      await expectLater(
        dataSource.readFile(archivePath, 'unk.dat.gz'),
        throwsFormatException,
        reason: '$length',
      );
    }
  });

  test('an archive gone from the disk throws', () async {
    await expectLater(
      dataSource.readFile('${folder.path}/gone.tar', 'cc.dat.gz'),
      throwsA(isA<FileSystemException>()),
    );
  });
}
