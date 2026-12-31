// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'column_layout_spread_mode_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ColumnLayoutSpreadModeDto {

@ColumnLayoutSpreadModeConverter() ColumnLayoutSpreadModeEnum get mode;
/// Create a copy of ColumnLayoutSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ColumnLayoutSpreadModeDtoCopyWith<ColumnLayoutSpreadModeDto> get copyWith => _$ColumnLayoutSpreadModeDtoCopyWithImpl<ColumnLayoutSpreadModeDto>(this as ColumnLayoutSpreadModeDto, _$identity);

  /// Serializes this ColumnLayoutSpreadModeDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ColumnLayoutSpreadModeDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ColumnLayoutSpreadModeDto&&(identical(other.mode, _this.mode) || other.mode == _this.mode));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ColumnLayoutSpreadModeDto;
  return Object.hash(runtimeType,_this.mode);
}

@override
String toString() {
  final _this = this as ColumnLayoutSpreadModeDto;
  return 'ColumnLayoutSpreadModeDto(mode: ${_this.mode})';
}


}

/// @nodoc
abstract mixin class $ColumnLayoutSpreadModeDtoCopyWith<$Res>  {
  factory $ColumnLayoutSpreadModeDtoCopyWith(ColumnLayoutSpreadModeDto value, $Res Function(ColumnLayoutSpreadModeDto) _then) = _$ColumnLayoutSpreadModeDtoCopyWithImpl;
@useResult
$Res call({
@ColumnLayoutSpreadModeConverter() ColumnLayoutSpreadModeEnum mode
});




}
/// @nodoc
class _$ColumnLayoutSpreadModeDtoCopyWithImpl<$Res>
    implements $ColumnLayoutSpreadModeDtoCopyWith<$Res> {
  _$ColumnLayoutSpreadModeDtoCopyWithImpl(this._self, this._then);

  final ColumnLayoutSpreadModeDto _self;
  final $Res Function(ColumnLayoutSpreadModeDto) _then;

/// Create a copy of ColumnLayoutSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? mode = null,}) {
  return _then(ColumnLayoutSpreadModeDto(
mode: null == mode ? _self.mode : mode // ignore: cast_nullable_to_non_nullable
as ColumnLayoutSpreadModeEnum,
  ));
}

}


/// Adds pattern-matching-related methods to [ColumnLayoutSpreadModeDto].
extension ColumnLayoutSpreadModeDtoPatterns on ColumnLayoutSpreadModeDto {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ColumnLayoutSpreadModeDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ColumnLayoutSpreadModeDto() when $default != null:
return $default(_that);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ColumnLayoutSpreadModeDto value)  $default,){
final _that = this;
switch (_that) {
case _ColumnLayoutSpreadModeDto():
return $default(_that);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ColumnLayoutSpreadModeDto value)?  $default,){
final _that = this;
switch (_that) {
case _ColumnLayoutSpreadModeDto() when $default != null:
return $default(_that);case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@ColumnLayoutSpreadModeConverter()  ColumnLayoutSpreadModeEnum mode)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ColumnLayoutSpreadModeDto() when $default != null:
return $default(_that.mode);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@ColumnLayoutSpreadModeConverter()  ColumnLayoutSpreadModeEnum mode)  $default,) {final _that = this;
switch (_that) {
case _ColumnLayoutSpreadModeDto():
return $default(_that.mode);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@ColumnLayoutSpreadModeConverter()  ColumnLayoutSpreadModeEnum mode)?  $default,) {final _that = this;
switch (_that) {
case _ColumnLayoutSpreadModeDto() when $default != null:
return $default(_that.mode);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ColumnLayoutSpreadModeDto implements ColumnLayoutSpreadModeDto {
  const _ColumnLayoutSpreadModeDto({@ColumnLayoutSpreadModeConverter() required this.mode});
  

@override@ColumnLayoutSpreadModeConverter() final  ColumnLayoutSpreadModeEnum mode;

/// Create a copy of ColumnLayoutSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ColumnLayoutSpreadModeDtoCopyWith<_ColumnLayoutSpreadModeDto> get copyWith => __$ColumnLayoutSpreadModeDtoCopyWithImpl<_ColumnLayoutSpreadModeDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ColumnLayoutSpreadModeDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ColumnLayoutSpreadModeDto&&(identical(other.mode, mode) || other.mode == mode));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,mode);
}

@override
String toString() {
    return 'ColumnLayoutSpreadModeDto(mode: $mode)';
}


}

/// @nodoc
abstract mixin class _$ColumnLayoutSpreadModeDtoCopyWith<$Res> implements $ColumnLayoutSpreadModeDtoCopyWith<$Res> {
  factory _$ColumnLayoutSpreadModeDtoCopyWith(_ColumnLayoutSpreadModeDto value, $Res Function(_ColumnLayoutSpreadModeDto) _then) = __$ColumnLayoutSpreadModeDtoCopyWithImpl;
@override @useResult
$Res call({
@ColumnLayoutSpreadModeConverter() ColumnLayoutSpreadModeEnum mode
});




}
/// @nodoc
class __$ColumnLayoutSpreadModeDtoCopyWithImpl<$Res>
    implements _$ColumnLayoutSpreadModeDtoCopyWith<$Res> {
  __$ColumnLayoutSpreadModeDtoCopyWithImpl(this._self, this._then);

  final _ColumnLayoutSpreadModeDto _self;
  final $Res Function(_ColumnLayoutSpreadModeDto) _then;

/// Create a copy of ColumnLayoutSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? mode = null,}) {
  return _then(_ColumnLayoutSpreadModeDto(
mode: null == mode ? _self.mode : mode // ignore: cast_nullable_to_non_nullable
as ColumnLayoutSpreadModeEnum,
  ));
}


}

// dart format on
