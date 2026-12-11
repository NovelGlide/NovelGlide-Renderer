import 'package:equatable/equatable.dart';

/// A pure-Dart rectangle value (viewport CSS pixels) for the reader.
///
/// Domain is Flutter-free, so the tapped-word anchor geometry can't ride a
/// `dart:ui` `Rect`. The
/// presentation layer maps this to a Flutter `Rect` when positioning the
/// lookup popover.
class ReaderRectEntity extends Equatable {
  const ReaderRectEntity({
    required this.x,
    required this.y,
    required this.width,
    required this.height,
  });

  /// Left edge in viewport CSS pixels.
  final double x;

  /// Top edge in viewport CSS pixels.
  final double y;

  final double width;
  final double height;

  @override
  List<Object?> get props => <Object?>[x, y, width, height];
}
