import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';

class ReaderSetStateEntity extends Equatable {
  const ReaderSetStateEntity({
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
    this.pageCfis = const <EpubCfi>[],
    this.isFixedLayout = false,
    this.isRtl = false,
  });

  final String? breadcrumb;
  final String? chapterIdentifier;
  final EpubCfi? startCfi;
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
  final List<EpubCfi> pageCfis;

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

  ReaderSetStateEntity copyWith({
    String? breadcrumb,
    String? chapterIdentifier,
    EpubCfi? startCfi,
    int? chapterCurrentPage,
    int? chapterTotalPage,
    bool? atStart,
    bool? atEnd,
    int? actualColumnCount,
    bool? canSpread,
    double? bookFraction,
    List<EpubCfi>? pageCfis,
    bool? isFixedLayout,
    bool? isRtl,
  }) {
    return ReaderSetStateEntity(
      breadcrumb: breadcrumb ?? this.breadcrumb,
      chapterIdentifier: chapterIdentifier ?? this.chapterIdentifier,
      startCfi: startCfi ?? this.startCfi,
      chapterCurrentPage: chapterCurrentPage ?? this.chapterCurrentPage,
      chapterTotalPage: chapterTotalPage ?? this.chapterTotalPage,
      atStart: atStart ?? this.atStart,
      atEnd: atEnd ?? this.atEnd,
      actualColumnCount: actualColumnCount ?? this.actualColumnCount,
      canSpread: canSpread ?? this.canSpread,
      bookFraction: bookFraction ?? this.bookFraction,
      pageCfis: pageCfis ?? this.pageCfis,
      isFixedLayout: isFixedLayout ?? this.isFixedLayout,
      isRtl: isRtl ?? this.isRtl,
    );
  }
}
