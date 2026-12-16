import 'package:novel_glide_renderer/src/highlight/highlight_style.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_section_entity.dart';

import 'common_fixtures.dart';

// ── Search results ──────────────────────────────────────────────────────────

const ReaderSearchResultEntity testSearchResult = ReaderSearchResultEntity(
  destination: 'chap01',
  excerpt: 'This is a test search result excerpt.',
);

// ── Highlights ──────────────────────────────────────────────────────────────

const ReaderHighlightEntity testHighlightEntity = ReaderHighlightEntity(
  id: 'highlight-001',
  cfi: testCfi,
  endCfi: testCfi2,
  color: 0xFFFFEB3B,
  style: HighlightStyle.highlight,
);

const ReaderHighlightEntity testHighlightEntity2 = ReaderHighlightEntity(
  id: 'highlight-002',
  cfi: testCfi,
  endCfi: testCfi2,
  color: 0xFF64B5F6,
  style: HighlightStyle.underline,
);

// ── Spine ───────────────────────────────────────────────────────────────────

/// A spine of only linear sections, [hrefs] in order.
ReaderSpineEntity buildLinearReaderSpine(Iterable<String> hrefs) =>
    ReaderSpineEntity(
      sections: <ReaderSpineSectionEntity>[
        for (final String href in hrefs)
          ReaderSpineSectionEntity(href: href, isLinear: true),
      ],
    );
