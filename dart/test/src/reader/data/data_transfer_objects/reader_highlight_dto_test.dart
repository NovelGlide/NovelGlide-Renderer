import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/highlight/domain/entities/highlight_style_enum.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_highlight_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';

import '../../../../helpers/reader_fixtures.dart';

// One highlight as the renderer receives it (`addHighlight`,
// `updateHighlight`, each element of `loadHighlights`). The DTO is
// encode-only, so `fromDomain` and `toJson` are its whole contract.
//
// Technique: decision table over the four styles and five sample colours.
void main() {
  group('ReaderHighlightDto.fromDomain', () {
    test('[Scenario] carries the id, both CFIs as strings, the colour as '
        '#rrggbb and the style', () {
      expect(
        ReaderHighlightDto.fromDomain(testHighlightEntity),
        ReaderHighlightDto(
          id: 'highlight-001',
          cfi: testHighlightEntity.cfi.cfiString,
          endCfi: testHighlightEntity.endCfi.cfiString,
          color: '#ffeb3b',
          style: HighlightStyleEnum.highlight,
        ),
      );
    });

    test('[DT] writes a colour as its #rrggbb, without the alpha byte', () {
      const Map<int, String> cssColors = <int, String>{
        0xFFFFEB3B: '#ffeb3b',
        0xFF64B5F6: '#64b5f6',
        0xFF81C784: '#81c784',
        0xFFF48FB1: '#f48fb1',
        0xFFCE93D8: '#ce93d8',
      };

      cssColors.forEach((int color, String css) {
        expect(
          ReaderHighlightDto.fromDomain(
            ReaderHighlightEntity(
              id: testHighlightEntity.id,
              cfi: testHighlightEntity.cfi,
              endCfi: testHighlightEntity.endCfi,
              color: color,
              style: testHighlightEntity.style,
            ),
          ).color,
          css,
        );
      });
    });
  });

  group('ReaderHighlightDto.toJson', () {
    for (final (HighlightStyleEnum style, String code)
        in <(HighlightStyleEnum, String)>[
          (HighlightStyleEnum.highlight, 'highlight'),
          (HighlightStyleEnum.underline, 'underline'),
          (HighlightStyleEnum.squiggly, 'squiggly'),
          (HighlightStyleEnum.strikethrough, 'strikethrough'),
        ]) {
      test('[DT] writes $style as "$code" among exactly five keys', () {
        final ReaderHighlightDto dto = ReaderHighlightDto(
          id: 'highlight-001',
          cfi: 'epubcfi(/6/4!/4/2/1:0)',
          endCfi: 'epubcfi(/6/4!/4/2/1:9)',
          color: '#ffeb3b',
          style: style,
        );

        expect(dto.toJson(), <String, dynamic>{
          'id': 'highlight-001',
          'cfi': 'epubcfi(/6/4!/4/2/1:0)',
          'endCfi': 'epubcfi(/6/4!/4/2/1:9)',
          'color': '#ffeb3b',
          'style': code,
        });
      });
    }
  });
}
