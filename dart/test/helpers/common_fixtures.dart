import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';

// ── EPUB CFIs ───────────────────────────────────────────────────────────────

const EpubCfiEntity testCfi = EpubCfiEntity(
  cfiString: 'epubcfi(/6/4[chap01]!/4/2/1:0)',
  chapterIdRef: 'chap01',
);
const EpubCfiEntity testCfi2 = EpubCfiEntity(
  cfiString: 'epubcfi(/6/8[chap02]!/4/2/1:0)',
  chapterIdRef: 'chap02',
);
