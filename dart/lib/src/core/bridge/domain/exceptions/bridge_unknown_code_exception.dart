import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_exception.dart';

/// One of the reader's outbound bridge code tables was asked to decode a
/// code no member owns. The DTOs carrying those enums are encode-only, so
/// reaching this means something started decoding a message the app only
/// sends.
class BridgeUnknownCodeException extends BridgeException {
  const BridgeUnknownCodeException()
    : super('A reader bridge message holds an enum code no member owns');
}
