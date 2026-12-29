import 'package:equatable/equatable.dart';

/// Represents a parsed EPUB Canonical Fragment Identifier.
///
/// Holds the raw CFI string together with the chapter identifier extracted
/// from it, so callers never need to re-parse the string after construction.
class EpubCfiEntity extends Equatable {
  const EpubCfiEntity({required this.cfiString, required this.chapterIdRef});

  /// The full EPUB CFI string.
  ///
  /// Example: `epubcfi(/6/4[chapter_03.xhtml]!/4/2/1:0)`
  final String cfiString;

  /// The spine-item id extracted from [cfiString].
  ///
  /// Example: `chapter_03.xhtml`
  final String chapterIdRef;

  @override
  List<Object?> get props => <Object?>[cfiString, chapterIdRef];
}
