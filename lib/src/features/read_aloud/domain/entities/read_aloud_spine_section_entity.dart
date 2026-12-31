import 'package:equatable/equatable.dart';

/// A section of the book's spine: its file name and whether it is linear.
/// A non-linear section (`linear="no"`, a footnote page) is shown only when a
/// link leads to it; the reader's forward page turn passes over it, and from
/// it goes on to the next linear section.
class ReadAloudSpineSectionEntity extends Equatable {
  const ReadAloudSpineSectionEntity({
    required this.href,
    required this.isLinear,
  });

  /// The file name, as the renderer reports the chapter on screen.
  final String href;

  final bool isLinear;

  @override
  List<Object?> get props => <Object?>[href, isLinear];
}
