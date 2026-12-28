// [D5] Equality of ReadAloudPageTurnEntity
// (lib/src/features/read_aloud/domain/entities/read_aloud_page_turn_entity.dart).
//
// Values are built through a non-const helper so each gets a distinct
// identity; `Equatable.==` short-circuits on `identical()` before `props` runs.
//
// Technique: mutation sensitivity — one field changed per case, so a `props`
// missing any field flips an assertion.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turn_entity.dart';

ReadAloudPageTurnEntity _build({
  int offset = 2,
  String pageStartCfi = 'epubcfi(/6/4!/4/2/1:6)',
}) => ReadAloudPageTurnEntity(offset: offset, pageStartCfi: pageStartCfi);

void main() {
  test('[D5] equal, hash code included, when every field is equal', () {
    final ReadAloudPageTurnEntity first = _build();
    final ReadAloudPageTurnEntity second = _build();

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
