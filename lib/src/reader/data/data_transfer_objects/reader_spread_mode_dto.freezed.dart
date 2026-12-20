// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_spread_mode_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderSpreadModeDto {

@ReaderSpreadModeConverter() SpreadMode get mode;
/// Create a copy of ReaderSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderSpreadModeDtoCopyWith<ReaderSpreadModeDto> get copyWith => _$ReaderSpreadModeDtoCopyWithImpl<ReaderSpreadModeDto>(this as ReaderSpreadModeDto, _$identity);

  /// Serializes this ReaderSpreadModeDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderSpreadModeDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderSpreadModeDto&&(identical(other.mode, _this.mode) || other.mode == _this.mode));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderSpreadModeDto;
  return Object.hash(runtimeType,_this.mode);
}

@override
String toString() {
  final _this = this as ReaderSpreadModeDto;
  return 'ReaderSpreadModeDto(mode: ${_this.mode})';
}


}

/// @nodoc
abstract mixin class $ReaderSpreadModeDtoCopyWith<$Res>  {
  factory $ReaderSpreadModeDtoCopyWith(ReaderSpreadModeDto value, $Res Function(ReaderSpreadModeDto) _then) = _$ReaderSpreadModeDtoCopyWithImpl;
@useResult
$Res call({
@ReaderSpreadModeConverter() SpreadMode mode
});




}
/// @nodoc
class _$ReaderSpreadModeDtoCopyWithImpl<$Res>
    implements $ReaderSpreadModeDtoCopyWith<$Res> {
  _$ReaderSpreadModeDtoCopyWithImpl(this._self, this._then);

  final ReaderSpreadModeDto _self;
  final $Res Function(ReaderSpreadModeDto) _then;

/// Create a copy of ReaderSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? mode = null,}) {
  return _then(ReaderSpreadModeDto(
mode: null == mode ? _self.mode : mode // ignore: cast_nullable_to_non_nullable
as SpreadMode,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderSpreadModeDto].
extension ReaderSpreadModeDtoPatterns on ReaderSpreadModeDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderSpreadModeDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderSpreadModeDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderSpreadModeDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderSpreadModeDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderSpreadModeDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderSpreadModeDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@ReaderSpreadModeConverter()  SpreadMode mode)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderSpreadModeDto() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@ReaderSpreadModeConverter()  SpreadMode mode)  $default,) {final _that = this;
switch (_that) {
case _ReaderSpreadModeDto():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@ReaderSpreadModeConverter()  SpreadMode mode)?  $default,) {final _that = this;
switch (_that) {
case _ReaderSpreadModeDto() when $default != null:
return $default(_that.mode);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderSpreadModeDto implements ReaderSpreadModeDto {
  const _ReaderSpreadModeDto({@ReaderSpreadModeConverter() required this.mode});
  

@override@ReaderSpreadModeConverter() final  SpreadMode mode;

/// Create a copy of ReaderSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderSpreadModeDtoCopyWith<_ReaderSpreadModeDto> get copyWith => __$ReaderSpreadModeDtoCopyWithImpl<_ReaderSpreadModeDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderSpreadModeDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderSpreadModeDto&&(identical(other.mode, mode) || other.mode == mode));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,mode);
}

@override
String toString() {
    return 'ReaderSpreadModeDto(mode: $mode)';
}


}

/// @nodoc
abstract mixin class _$ReaderSpreadModeDtoCopyWith<$Res> implements $ReaderSpreadModeDtoCopyWith<$Res> {
  factory _$ReaderSpreadModeDtoCopyWith(_ReaderSpreadModeDto value, $Res Function(_ReaderSpreadModeDto) _then) = __$ReaderSpreadModeDtoCopyWithImpl;
@override @useResult
$Res call({
@ReaderSpreadModeConverter() SpreadMode mode
});




}
/// @nodoc
class __$ReaderSpreadModeDtoCopyWithImpl<$Res>
    implements _$ReaderSpreadModeDtoCopyWith<$Res> {
  __$ReaderSpreadModeDtoCopyWithImpl(this._self, this._then);

  final _ReaderSpreadModeDto _self;
  final $Res Function(_ReaderSpreadModeDto) _then;

/// Create a copy of ReaderSpreadModeDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? mode = null,}) {
  return _then(_ReaderSpreadModeDto(
mode: null == mode ? _self.mode : mode // ignore: cast_nullable_to_non_nullable
as SpreadMode,
  ));
}


}

// dart format on
