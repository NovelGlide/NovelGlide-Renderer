// The wire shape of [ReadAloudHighlightDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// A tag in a test name names the behaviour it pins:
// - [D1] readAloudHighlight is written with the keys startCfi and endCfi,
//   and elementId and readFromCfi only when there is one.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_highlight_dto.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:11)';

void main() {
  group('ReadAloudHighlightDto', () {
    test('[D1] writes exactly the keys startCfi and endCfi', () {
      const ReadAloudHighlightDto highlight = ReadAloudHighlightDto(
        startCfi: _startCfi,
        endCfi: _endCfi,
      );

      expect(highlight.toJson(), <String, dynamic>{
        'startCfi': _startCfi,
        'endCfi': _endCfi,
      });
    });

    test('[D1] writes the elementId beside the two positions when there is '
        'one', () {
      const ReadAloudHighlightDto highlight = ReadAloudHighlightDto(
        startCfi: _startCfi,
        endCfi: _endCfi,
        elementId: 'p1',
      );

      expect(highlight.toJson(), <String, dynamic>{
        'startCfi': _startCfi,
        'endCfi': _endCfi,
        'elementId': 'p1',
      });
    });

    test('[D1] writes the readFromCfi beside the two positions when there is '
        'one', () {
      const ReadAloudHighlightDto highlight = ReadAloudHighlightDto(
        startCfi: _startCfi,
        endCfi: _endCfi,
        readFromCfi: 'epubcfi(/6/4!/4/2/1:6)',
      );

      expect(highlight.toJson(), <String, dynamic>{
        'startCfi': _startCfi,
        'endCfi': _endCfi,
        'readFromCfi': 'epubcfi(/6/4!/4/2/1:6)',
      });
    });
  });
}
