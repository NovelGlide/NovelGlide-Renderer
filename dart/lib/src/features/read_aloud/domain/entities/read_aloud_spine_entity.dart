import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_section_entity.dart';

/// Sections of the book's spine in reading order: the whole spine as the
/// renderer reports it, or the chapters one read-aloud run moves through.
///
/// A chapter identifier the renderer reports is the chapter's container path
/// (`OPS/chapter_001.xhtml`, base dir included), while a section's href may be
/// the name relative to the package document (`chapter_001.xhtml`). They are
/// therefore joined by a **path suffix at a `/` boundary**, never a literal
/// compare, which would miss every book whose container has a base dir. A `#`
/// is part of the name, not a fragment (`a#b.xhtml` names a file).
class ReadAloudSpineEntity extends Equatable {
  const ReadAloudSpineEntity({required this.sections});

  final List<ReadAloudSpineSectionEntity> sections;

  /// The section file names, in order.
  List<String> get hrefs => <String>[
    for (final ReadAloudSpineSectionEntity section in sections) section.href,
  ];

  /// The index of the section [chapterIdentifier] names, -1 for none: the
  /// longest match, since one href may be the tail of another's (a flat
  /// `ch.xhtml` beside a nested `part2/ch.xhtml`).
  int findIndexOf(String chapterIdentifier) {
    int bestIndex = -1;
    for (int i = 0; i < sections.length; i++) {
      final String href = sections[i].href;
      final bool isMatch =
          chapterIdentifier == href || chapterIdentifier.endsWith('/$href');
      if (isMatch &&
          (bestIndex < 0 || href.length > sections[bestIndex].href.length)) {
        bestIndex = i;
      }
    }
    return bestIndex;
  }

  /// The chapters a read-aloud run moves through, in the order the reader's
  /// forward page turn reaches them (〈朗讀〉六．2): the linear sections; from a
  /// non-linear one on screen ([reportedChapter]), that one and the linear
  /// sections after it; or only the one on screen when this spine does not
  /// hold it. That one is listed as linear: the run reads it like any page.
  ReadAloudSpineEntity listChaptersOfRun(String? reportedChapter) {
    if (reportedChapter == null) {
      return _listLinearSectionsAfter(-1);
    }
    final int reportedIndex = findIndexOf(reportedChapter);
    if (reportedIndex < 0) {
      return ReadAloudSpineEntity(
        sections: <ReadAloudSpineSectionEntity>[
          ReadAloudSpineSectionEntity(href: reportedChapter, isLinear: true),
        ],
      );
    }
    if (sections[reportedIndex].isLinear) {
      return _listLinearSectionsAfter(-1);
    }
    return ReadAloudSpineEntity(
      sections: <ReadAloudSpineSectionEntity>[
        sections[reportedIndex],
        ..._listLinearSectionsAfter(reportedIndex).sections,
      ],
    );
  }

  /// The linear sections after [index].
  ReadAloudSpineEntity _listLinearSectionsAfter(int index) {
    return ReadAloudSpineEntity(
      sections: <ReadAloudSpineSectionEntity>[
        for (final ReadAloudSpineSectionEntity section in sections.skip(
          index + 1,
        ))
          if (section.isLinear) section,
      ],
    );
  }

  @override
  List<Object?> get props => <Object?>[sections];
}
