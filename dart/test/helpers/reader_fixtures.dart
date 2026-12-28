import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_style_enum.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_section_entity.dart';
import 'package:novel_glide_renderer/src/features/search/domain/entities/search_result_entity.dart';

import 'common_fixtures.dart';

// ── Search results ──────────────────────────────────────────────────────────

const SearchResultEntity testSearchResult = SearchResultEntity(
  destination: 'chap01',
  excerpt: 'This is a test search result excerpt.',
);

// ── Highlights ──────────────────────────────────────────────────────────────

const HighlightEntity testHighlightEntity = HighlightEntity(
  id: 'highlight-001',
  cfi: testCfi,
  endCfi: testCfi2,
  color: 0xFFFFEB3B,
  style: HighlightStyleEnum.highlight,
);

const HighlightEntity testHighlightEntity2 = HighlightEntity(
  id: 'highlight-002',
  cfi: testCfi,
  endCfi: testCfi2,
  color: 0xFF64B5F6,
  style: HighlightStyleEnum.underline,
);

// ── Spine ───────────────────────────────────────────────────────────────────

/// A spine of only linear sections, [hrefs] in order.
ReadAloudSpineEntity buildLinearReadAloudSpine(Iterable<String> hrefs) =>
    ReadAloudSpineEntity(
      sections: <ReadAloudSpineSectionEntity>[
        for (final String href in hrefs)
          ReadAloudSpineSectionEntity(href: href, isLinear: true),
      ],
    );
