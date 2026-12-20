import 'package:equatable/equatable.dart';

/// A character of a highlighted sentence that starts a new page.
class ReaderReadAloudPageTurnEntity extends Equatable {
  const ReaderReadAloudPageTurnEntity({
    required this.offset,
    required this.pageStartCfi,
  });

  /// The character's UTF-16 offset counted from the sentence's first
  /// character, 0 to length - 1; the turn sits at offset / length of the
  /// sentence.
  final int offset;

  /// The position of that character, where the new page starts.
  final String pageStartCfi;

  @override
  List<Object?> get props => <Object?>[offset, pageStartCfi];
}
