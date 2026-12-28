import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';

/// The content of a tapped footnote, sent by the WebView once it has laid
/// the note out.
class FootnoteEntity extends Equatable {
  const FootnoteEntity({
    required this.runs,
    required this.href,
    required this.isTargetOnPage,
  });

  /// The footnote's text in order, each run with the reading the book puts
  /// over it. A line break is a run of its own.
  final List<RubyRunEntity> runs;

  /// The href of the footnote target within the book.
  final String href;

  /// Whether the footnote target is still displayed on the page. A target
  /// the book marks as a footnote is hidden, so there is nothing to go to.
  final bool isTargetOnPage;

  /// The footnote's plain text, without the readings.
  String get text => runs.map((RubyRunEntity run) => run.text).join();

  @override
  List<Object?> get props => <Object?>[runs, href, isTargetOnPage];
}
