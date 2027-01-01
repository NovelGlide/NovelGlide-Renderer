import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_entity.dart';

/// What a screen reader finds on one page: the one in view, or one beside it.
class ScreenReaderPageEntity extends Equatable {
  const ScreenReaderPageEntity({
    required this.offset,
    required this.sectionIndex,
    required this.page,
    required this.pieces,
  });

  /// 0 for the page in view, -1 for the one before it, 1 for the one after it.
  final int offset;

  final int sectionIndex;

  /// Which page of its section it is, from 1.
  final int page;

  /// In reading order; empty for a blank page.
  final List<ScreenReaderPieceEntity> pieces;

  @override
  List<Object?> get props => <Object?>[offset, sectionIndex, page, pieces];
}
