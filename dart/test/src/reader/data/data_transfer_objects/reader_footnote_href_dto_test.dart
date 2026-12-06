// 〈閱讀器〉註腳: `footnoteClick` and `footnoteContentFailed` both carry only
// `{href}`. Read only through the wire map (`fromJson` / `toJson`).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_footnote_href_dto.dart';

void main() {
  group('ReaderFootnoteHrefDto', () {
    test('[行為1] the href survives the wire round trip', () {
      final Map<String, dynamic> json = ReaderFootnoteHrefDto.fromJson(
        <String, dynamic>{'href': 'notes.xhtml#fn1'},
      ).toJson();

      expect(json, <String, dynamic>{'href': 'notes.xhtml#fn1'});
    });

    test(
      '[行為1] a message without href is rejected, never read as an empty href',
      () {
        expect(
          () => ReaderFootnoteHrefDto.fromJson(<String, dynamic>{}),
          throwsA(isA<TypeError>()),
        );
      },
    );

    test(
      '[行為1] only the href is kept: text and isTargetOnPage sent anyway are dropped',
      () {
        final Map<String, dynamic> json = ReaderFootnoteHrefDto.fromJson(
          <String, dynamic>{
            'href': 'notes.xhtml#fn1',
            'text': 'x',
            'isTargetOnPage': true,
          },
        ).toJson();

        expect(json.keys.toSet(), <String>{'href'});
      },
    );
  });
}
