// Equality of ReaderReadAloudSentenceBeforeEntity
// (lib/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart).
//
// Values are built through a non-const helper so each gets a distinct
// identity; `Equatable.==` short-circuits on `identical()` before `props` runs.
//
// Technique: mutation sensitivity — one field changed per case, so a `props`
// missing either field flips an assertion.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';

ReaderReadAloudSentenceBeforeEntity _build({
  String? text = '他問。',
  bool isSectionStart = true,
}) => ReaderReadAloudSentenceBeforeEntity(
  sentence: text == null
      ? null
      : ReaderReadAloudSentenceEntity(
          text: text,
          startCfi: 'epubcfi(/6/4!/4/2/1:0)',
          endCfi: 'epubcfi(/6/4!/4/2/1:3)',
        ),
  isSectionStart: isSectionStart,
);

void main() {
  test('equal, hash code included, when both fields are equal', () {
    expect(_build(), _build());
    expect(_build().hashCode, _build().hashCode);
    expect(_build(text: null), _build(text: null));
  });

  test('unequal when only the sentence differs', () {
    expect(_build(), isNot(_build(text: '我說。')));
    expect(_build(), isNot(_build(text: null)));
  });

  test('unequal when only isSectionStart differs', () {
    expect(_build(), isNot(_build(isSectionStart: false)));
  });
}
