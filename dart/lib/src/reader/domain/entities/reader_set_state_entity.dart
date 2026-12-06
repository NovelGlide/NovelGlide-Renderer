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
    );
  }
}
