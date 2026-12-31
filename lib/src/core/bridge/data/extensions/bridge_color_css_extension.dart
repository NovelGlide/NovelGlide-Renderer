import 'dart:ui';

/// Converts a [Color] to the CSS the renderer takes.
extension BridgeColorCssExtension on Color {
  /// This colour as a CSS `rgba()` string: `rgba(red, green, blue, alpha)`,
  /// with the channels on a 0–255 scale and the alpha on a 0–1 scale.
  String toCssRgba() {
    final double red = r * 255;
    final double green = g * 255;
    final double blue = b * 255;
    final String alpha = a.toStringAsFixed(1);

    return 'rgba($red, $green, $blue, $alpha)';
  }
}
