import 'package:equatable/equatable.dart';

/// The pages whose marks over the text have changed.
class TextMarkRepaintedPagesEntity extends Equatable {
  const TextMarkRepaintedPagesEntity({
    required this.sectionCfi,
    required this.pages,
  });

  /// The CFI of the section the pages are in.
  final String sectionCfi;

  /// The pages of that section, from 1, counted as the page in view is
  /// (`ReadingPositionStateEntity.chapterCurrentPage`).
  final List<int> pages;

  @override
  List<Object?> get props => <Object?>[sectionCfi, pages];
}
