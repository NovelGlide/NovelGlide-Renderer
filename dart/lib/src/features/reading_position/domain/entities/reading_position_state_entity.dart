import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';

class ReadingPositionStateEntity extends Equatable {
  const ReadingPositionStateEntity({
    this.breadcrumb,
    this.chapterIdentifier,
    this.startCfi,
    this.chapterCurrentPage,
    this.chapterTotalPage,
    this.atStart = false,
    this.atEnd = false,
    this.actualColumnCount = 1,
    this.canSpread,
    this.bookFraction,
    this.pageCfis = const <EpubCfiEntity>[],
    this.isFixedLayout = false,
    this.isRtl = false,
  });

  final String? breadcrumb;
  final String? chapterIdentifier;
  final EpubCfiEntity? startCfi;
  final int? chapterCurrentPage;
  final int? chapterTotalPage;
  final bool? atStart;
  final bool? atEnd;
  final int? actualColumnCount;
  final bool? canSpread;

  /// Book-level reading progress (0..1) reported by foliate-js's relocate
  /// event. Null until the renderer has emitted at least one setState.
  final double? bookFraction;

  /// The CFI of each page a fixed-layout spread shows, in reading order: one,
  /// or two for a pair. Empty for a reflowed book, whose page is a range of
  /// [startCfi]. A bookmark on the second page of a pair is in view when its
  /// CFI is one of these.
  final List<EpubCfiEntity> pageCfis;

  /// Whether the file in view is laid out as pages. A book may mix
  /// fixed-layout and reflowed files, so this can change from page to page.
  final bool isFixedLayout;

  /// Whether the host should take left to mean the next page: true when the
  /// book declares that its pages go from right to left, or the text in view
  /// is vertical. It can change from one chapter to the next, except in a book
  /// that mixes fixed-layout and reflowed files. The renderer turns pages in
  /// reading order and never by this.
  final bool isRtl;

  @override
  List<Object?> get props => <Object?>[
    breadcrumb,
    chapterIdentifier,
    startCfi,
    chapterCurrentPage,
    chapterTotalPage,
    atStart,
    atEnd,
    actualColumnCount,
    canSpread,
    bookFraction,
    pageCfis,
    isFixedLayout,
    isRtl,
  ];
}
