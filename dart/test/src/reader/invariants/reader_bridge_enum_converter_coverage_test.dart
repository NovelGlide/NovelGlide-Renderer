import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// Source-scanning invariant test: every enum-typed field of a DTO under
/// `lib/src/reader/data/data_transfer_objects/` carries a
/// `@Reader…Converter()`.
///
/// Why this needs a guard: every bridge code equals its member's name today,
/// so a field that loses its annotation — or a new enum field added without
/// one — still compiles and still sends the same bytes, through
/// json_serializable's own member-name encoding. Every string assertion keeps
/// passing. The difference shows only when a member is renamed: the wire
/// string follows the rename, and the renderer, which compares literals of
/// its own, takes its fallback branch without an error on either side.
///
/// Known blind spots, each kept from going quiet:
/// - "enum-typed" means a type name declared with `enum` somewhere under
///   `lib/`. A field typed with an enum from a package or the SDK is not
///   seen.
/// - The scan reads freezed's `factory X({ … }) = _X;` declaration. A DTO
///   file it finds no such factory in fails, unless [_handWrittenDtos] names
///   it.
/// - The anchor pins the fields coded today, so a scan that stopped matching
///   fails instead of passing on an empty list.
void main() {
  test('every enum-typed field of a reader DTO carries a '
      '@Reader…Converter()', () {
    final Set<String> enumNames = _listEnumNamesDeclaredInLib();
    final List<String> converted = <String>[];
    final List<String> unconverted = <String>[];
    final List<String> unreadable = <String>[];

    for (final File file in _listReaderDtoFiles()) {
      final String fileName = file.uri.pathSegments.last;
      final List<String> parameters = _readFreezedParameters(file);
      if (parameters.isEmpty && !_handWrittenDtos.contains(fileName)) {
        unreadable.add(fileName);
      }

      for (final String parameter in parameters) {
        final String? field = _findEnumFieldName(parameter, enumNames);
        if (field == null) {
          // Skip-flow: not an enum-typed field, nothing to require.
          continue;
        }
        (_readerConverter.hasMatch(parameter) ? converted : unconverted).add(
          '$fileName:$field',
        );
      }
    }

    expect(
      unconverted,
      isEmpty,
      reason:
          'these enum fields would cross the bridge as their member names, '
          'so renaming a member would change what the renderer receives. '
          'Add a @Reader…Converter() to each',
    );
    expect(
      unreadable,
      isEmpty,
      reason:
          'this scan cannot read these DTO files — extend _freezedFactory, '
          'or name a hand-written DTO that holds no enum in '
          '_handWrittenDtos',
    );
    // Anchor: the five enum fields coded today.
    expect(
      converted,
      containsAll(<String>[
        'reader_reading_aid_dto.dart:zhReadingMode',
        'reader_reading_aid_dto.dart:language',
        'reader_spread_mode_dto.dart:mode',
        'reader_highlight_dto.dart:style',
        'reader_chapter_load_failure_dto.dart:cause',
      ]),
      reason:
          'the scan no longer finds a field it found before — the '
          'declaration shape changed and the patterns here stopped '
          'matching. Fix the patterns, do not shorten this list',
    );
  });
}

/// The reader's DTO source files, generated parts left out.
List<File> _listReaderDtoFiles() {
  final Directory root = Directory('lib/src/reader/data/data_transfer_objects');
  expect(
    root.existsSync(),
    isTrue,
    reason: 'expected to run from the package root (flutter test cwd)',
  );
  return <File>[
    for (final File file in root.listSync().whereType<File>())
      if (file.path.endsWith('_dto.dart')) file,
  ];
}

/// The parameters of every freezed factory [file] declares, annotations
/// included and comments removed. Empty when it declares none.
List<String> _readFreezedParameters(File file) {
  final String source = file.readAsStringSync().replaceAll(_comment, '');
  return <String>[
    for (final RegExpMatch factory in _freezedFactory.allMatches(source))
      ..._splitParameters(factory.group(1)!),
  ];
}

/// The field [parameter] declares when its type names one of [enumNames],
/// otherwise null.
String? _findEnumFieldName(String parameter, Set<String> enumNames) {
  final List<String> words = <String>[
    for (final RegExpMatch word in _word.allMatches(
      parameter.replaceAll(_annotation, ' '),
    ))
      word.group(0)!,
  ];
  if (words.length < 2) {
    // The piece after a trailing comma declares nothing.
    return null;
  }
  // Every word but the last belongs to the type; the last is the field's
  // name.
  final Iterable<String> typeWords = words.take(words.length - 1);
  return typeWords.any(enumNames.contains) ? words.last : null;
}

/// Every type name declared with `enum` in a hand-written file under `lib/`.
Set<String> _listEnumNamesDeclaredInLib() {
  final Set<String> names = <String>{};
  for (final File file in Directory(
    'lib',
  ).listSync(recursive: true).whereType<File>()) {
    if (!file.path.endsWith('.dart') ||
        file.path.endsWith('.freezed.dart') ||
        file.path.endsWith('.g.dart')) {
      // Skip-flow: generated parts and non-Dart files declare no enum.
      continue;
    }
    for (final RegExpMatch match in _enumDeclaration.allMatches(
      file.readAsStringSync(),
    )) {
      names.add(match.group(1)!);
    }
  }
  expect(names, isNotEmpty, reason: 'no enum declaration found under lib/');
  return names;
}

/// A factory's parameter list, cut at the commas that are not inside a
/// generic type or an annotation's arguments.
List<String> _splitParameters(String parameters) {
  final List<String> pieces = <String>[];
  final StringBuffer piece = StringBuffer();
  int depth = 0;
  for (final String character in parameters.split('')) {
    if (character == ',' && depth == 0) {
      pieces.add(piece.toString());
      piece.clear();
      // Skip-flow: the comma itself belongs to neither parameter.
      continue;
    }
    if ('<([{'.contains(character)) {
      depth++;
    } else if ('>)]}'.contains(character)) {
      depth--;
    }
    piece.write(character);
  }
  pieces.add(piece.toString());
  return pieces;
}

/// The envelope every message travels in: a route name and an already
/// encoded payload, no field of its own typed with an enum.
const Set<String> _handWrittenDtos = <String>{'reader_web_message_dto.dart'};

final RegExp _comment = RegExp(r'//.*');

final RegExp _enumDeclaration = RegExp(r'^enum\s+(\w+)', multiLine: true);

/// A freezed factory with named parameters, which are captured.
final RegExp _freezedFactory = RegExp(
  r'factory\s+[\w.]+\(\s*\{(.*?)\}\s*\)\s*=\s*\w+;',
  dotAll: true,
);

/// An annotation with its arguments, one level of nested parentheses deep.
final RegExp _annotation = RegExp(r'@\w+(?:\((?:[^()]|\([^()]*\))*\))?');

final RegExp _readerConverter = RegExp(r'@Reader\w+Converter\(\)');

final RegExp _word = RegExp(r'[A-Za-z_]\w*');
