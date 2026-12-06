// Equality of ReaderReadAloudSentencesEntity
// (lib/src/reader/domain/entities/reader_read_aloud_sentences_entity.dart).
//
// Values are built through a non-const helper so each gets a distinct
// identity; `Equatable.==` short-circuits on `identical()` before `props` runs.
//
// Technique: mutation sensitivity — one field changed per case, so a `props`
// missing any field flips an assertion.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentences_entity.dart';

ReaderReadAloudSentencesEntity _build({
  String text = '他問。',
  int readFromOffset = 2,
  bool isSectionStart = false,
  bool isSectionEnd = true,
}) => ReaderReadAloudSentencesEntity(
  sentences: <ReaderReadAloudSentenceEntity>[
    ReaderReadAloudSentenceEntity(
      text: text,
      startCfi: 'epubcfi(/6/4!/4/2/1:0)',
      endCfi: 'epubcfi(/6/4!/4/2/1:3)',
    ),
  ],
  readFromOffset: readFromOffset,
  isSectionStart: isSectionStart,
  isSectionEnd: isSectionEnd,
);

void main() {
  test('equal, hash code included, when every field is equal', () {
    expect(_build(), _build());
    expect(_build().hashCode, _build().hashCode);
  });

  test('unequal when only the sentences differ', () {
    expect(_build(), isNot(_build(text: '我說。')));
  });

  test('unequal when only readFromOffset differs', () {
    expect(_build(), isNot(_build(readFromOffset: 0)));
  });

  test('unequal when only isSectionStart differs', () {
    expect(_build(), isNot(_build(isSectionStart: true)));
  });

  test('unequal when only isSectionEnd differs', () {
    expect(_build(), isNot(_build(isSectionEnd: false)));
  });

  test('empty has no sentence, starts nothing and ends the section', () {
    expect(
      const ReaderReadAloudSentencesEntity.empty(),
      const ReaderReadAloudSentencesEntity(
        sentences: <ReaderReadAloudSentenceEntity>[],
        readFromOffset: 0,
        isSectionStart: false,
        isSectionEnd: true,
      ),
    );
  });
}
