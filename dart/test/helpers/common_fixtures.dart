import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';

// ── EPUB CFIs ───────────────────────────────────────────────────────────────

const EpubCfi testCfi = EpubCfi(
  cfiString: 'epubcfi(/6/4[chap01]!/4/2/1:0)',
  chapterIdRef: 'chap01',
);
const EpubCfi testCfi2 = EpubCfi(
  cfiString: 'epubcfi(/6/8[chap02]!/4/2/1:0)',
  chapterIdRef: 'chap02',
);
