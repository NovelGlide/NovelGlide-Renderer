// Unit tests for HighlightTextSelectionEntity.props
// (lib/src/features/highlight/domain/entities/highlight_text_selection_entity.dart).
//
// The constructor is already exercised through a non-const call site
// elsewhere (`HighlightTextSelectionDataDto.toDomain()`), so this file is
// scoped to `props`. Two `const HighlightTextSelectionEntity` literals built
// with identical arguments are canonicalized to ONE instance by the front
// end, and `Equatable.==`'s `identical()` check short-circuits before
// `props` ever runs — so every pair below is built through a non-const
// helper to force distinct identities and force a genuine field-by-field
// comparison.
//
// Technique: Mutation sensitivity — one field isolated per case, so a
// mutant dropping any one of startCfi / endCfi / text from `props` flips
// the assertion.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_text_selection_entity.dart';

EpubCfiEntity _buildCfi(String suffix) => EpubCfiEntity(
  cfiString: 'epubcfi(/6/4[chapter_01.xhtml]!/4/2/1:$suffix)',
  chapterIdRef: 'chapter_$suffix',
);

HighlightTextSelectionEntity _build({
  EpubCfiEntity? startCfi,
  EpubCfiEntity? endCfi,
  String text = 'selected text',
}) => HighlightTextSelectionEntity(
  startCfi: startCfi ?? _buildCfi('1'),
  endCfi: endCfi ?? _buildCfi('2'),
  text: text,
);

void main() {
  group('HighlightTextSelectionEntity — props / equality contract', () {
    test('TC-RTS-01 [EP]: instances built from the same field values are '
        'equal and share hashCode', () {
      expect(_build(), equals(_build()));
      expect(_build().hashCode, _build().hashCode);
    });

    test('TC-RTS-02 [Mutation]: differing only in startCfi makes instances '
        'unequal', () {
      expect(
        _build(startCfi: _buildCfi('1')),
        isNot(equals(_build(startCfi: _buildCfi('9')))),
      );
    });

    test('TC-RTS-03 [Mutation]: differing only in endCfi makes instances '
        'unequal', () {
      expect(
        _build(endCfi: _buildCfi('2')),
        isNot(equals(_build(endCfi: _buildCfi('9')))),
      );
    });

    test(
      'TC-RTS-04 [Mutation]: differing only in text makes instances unequal',
      () {
        expect(_build(text: 'a'), isNot(equals(_build(text: 'b'))));
      },
    );
  });
}
