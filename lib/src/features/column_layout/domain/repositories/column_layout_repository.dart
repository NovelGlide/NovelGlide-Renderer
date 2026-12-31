import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';

/// Sets how many columns a page shows and how wide each may be.
abstract class ColumnLayoutRepository {
  set spreadMode(ColumnLayoutSpreadModeEnum mode);

  /// Pin the renderer's per-column max inline size (CSS pixels). Locks
  /// the spread-feasibility threshold inside Flutter's contract space
  /// rather than inheriting foliate-js's default. Idempotent on the
  /// renderer side; safe to call once at reader init.
  set maxInlineSize(int pixels);
}
