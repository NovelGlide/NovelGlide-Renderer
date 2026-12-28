// Unit tests for ReaderRenderFailedException
// (the reader's render failure exception).
//
// Every call site in the codebase (`reader_web_view_data_source_impl.dart`,
// `reader_core_web_view_repository_impl.dart`, the cubit tests) constructs
// this with zero arguments, which the compiler folds to a compile-time
// constant — the constructor declaration never runs at runtime. A
// constructor tear-off is a plain call expression, so there is nothing to
// fold.
//
// Technique: Equivalence partitioning (default vs. overridden message),
// proven through toString so a dropped `super(message)` forward fails a
// test.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_render_failed_exception.dart';

void main() {
  group('ReaderRenderFailedException', () {
    const ReaderRenderFailedException Function({String message}) create =
        ReaderRenderFailedException.new;

    test('TC-RRF-01 [EP]: default message', () {
      final ReaderRenderFailedException exception = create();

      expect(exception.message, 'The book failed to render.');
      expect(
        exception.toString(),
        'ReaderRenderFailedException: The book failed to render.',
      );
      expect(exception, isA<ReaderException>());
    });

    test('TC-RRF-02 [Mutation]: an overridden message replaces the default '
        '(kills a dropped `super(message)` forward mutant)', () {
      final ReaderRenderFailedException exception = create(
        message: 'custom render failure',
      );

      expect(exception.message, 'custom render failure');
      expect(
        exception.toString(),
        'ReaderRenderFailedException: custom render failure',
      );
    });
  });
}
