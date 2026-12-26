import 'dart:typed_data';

/// The picture the native side answers with, in the one form its platform has.
class WebViewSnapshotDto {
  const WebViewSnapshotDto({
    this.width,
    this.height,
    this.textureId,
    this.pixels,
    this.png,
  });

  factory WebViewSnapshotDto.fromMap(Map<Object?, Object?> map) =>
      WebViewSnapshotDto(
        width: map['width'] as int?,
        height: map['height'] as int?,
        textureId: map['textureId'] as int?,
        pixels: map['pixels'] as Uint8List?,
        png: map['png'] as Uint8List?,
      );

  /// The size in pixels; null on iOS, where the PNG holds it.
  final int? width;
  final int? height;

  /// The GPU texture the picture is in, from Android 13 on. It holds a full
  /// screen of memory until it is released.
  final int? textureId;

  /// The picture as RGBA bytes, before Android 13.
  final Uint8List? pixels;

  /// The picture as a PNG, on iOS.
  final Uint8List? png;
}
