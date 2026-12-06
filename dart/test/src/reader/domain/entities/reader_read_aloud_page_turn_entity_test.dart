// [D5] Equality of ReaderReadAloudPageTurnEntity
// (lib/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart).
//
// Values are built through a non-const helper so each gets a distinct
// identity; `Equatable.==` short-circuits on `identical()` before `props` runs.
//
// Technique: mutation sensitivity — one field changed per case, so a `props`
// missing any field flips an assertion.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';

ReaderReadAloudPageTurnEntity _build({
  int offset = 2,
  String pageStartCfi = 'epubcfi(/6/4!/4/2/1:6)',
}) => ReaderReadAloudPageTurnEntity(offset: offset, pageStartCfi: pageStartCfi);

void main() {
  test('[D5] equal, hash code included, when every field is equal', () {
    final ReaderReadAloudPageTurnEntity first = _build();
    final ReaderReadAloudPageTurnEntity second = _build();

    expect(identical(first, second), isFalse);
    expect(first, second);
    expect(first.hashCode, second.hashCode);
  });

  test('[D5] unequal when only offset differs', () {
    expect(_build(), isNot(_build(offset: 3)));
  });

  test('[D5] unequal when only pageStartCfi differs', () {
    expect(_build(), isNot(_build(pageStartCfi: 'epubcfi(/6/4!/4/2/1:7)')));
  });
}
