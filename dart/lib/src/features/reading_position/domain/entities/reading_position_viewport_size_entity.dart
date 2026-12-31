import 'package:equatable/equatable.dart';

/// The size of the WebView the page is laid out in, in CSS pixels, which are
/// Flutter's logical pixels, rounded to whole ones by the WebView.
class ReadingPositionViewportSizeEntity extends Equatable {
  const ReadingPositionViewportSizeEntity({
    required this.width,
    required this.height,
  });

  final double width;
  final double height;

  @override
  List<Object?> get props => <Object?>[width, height];
}
