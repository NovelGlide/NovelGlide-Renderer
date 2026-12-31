// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reading_position_layout_settled_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadingPositionLayoutSettledDto {

 double get viewportWidth; double get viewportHeight;
/// Create a copy of ReadingPositionLayoutSettledDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadingPositionLayoutSettledDtoCopyWith<ReadingPositionLayoutSettledDto> get copyWith => _$ReadingPositionLayoutSettledDtoCopyWithImpl<ReadingPositionLayoutSettledDto>(this as ReadingPositionLayoutSettledDto, _$identity);

  /// Serializes this ReadingPositionLayoutSettledDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReadingPositionLayoutSettledDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadingPositionLayoutSettledDto&&(identical(other.viewportWidth, _this.viewportWidth) || other.viewportWidth == _this.viewportWidth)&&(identical(other.viewportHeight, _this.viewportHeight) || other.viewportHeight == _this.viewportHeight));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadingPositionLayoutSettledDto;
  return Object.hash(runtimeType,_this.viewportWidth,_this.viewportHeight);
}

@override
String toString() {
  final _this = this as ReadingPositionLayoutSettledDto;
  return 'ReadingPositionLayoutSettledDto(viewportWidth: ${_this.viewportWidth}, viewportHeight: ${_this.viewportHeight})';
}


}

/// @nodoc
abstract mixin class $ReadingPositionLayoutSettledDtoCopyWith<$Res>  {
  factory $ReadingPositionLayoutSettledDtoCopyWith(ReadingPositionLayoutSettledDto value, $Res Function(ReadingPositionLayoutSettledDto) _then) = _$ReadingPositionLayoutSettledDtoCopyWithImpl;
@useResult
$Res call({
 double viewportWidth, double viewportHeight
});




}
/// @nodoc
class _$ReadingPositionLayoutSettledDtoCopyWithImpl<$Res>
    implements $ReadingPositionLayoutSettledDtoCopyWith<$Res> {
  _$ReadingPositionLayoutSettledDtoCopyWithImpl(this._self, this._then);

  final ReadingPositionLayoutSettledDto _self;
  final $Res Function(ReadingPositionLayoutSettledDto) _then;

/// Create a copy of ReadingPositionLayoutSettledDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? viewportWidth = null,Object? viewportHeight = null,}) {
  return _then(ReadingPositionLayoutSettledDto(
viewportWidth: null == viewportWidth ? _self.viewportWidth : viewportWidth // ignore: cast_nullable_to_non_nullable
as double,viewportHeight: null == viewportHeight ? _self.viewportHeight : viewportHeight // ignore: cast_nullable_to_non_nullable
as double,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadingPositionLayoutSettledDto].
extension ReadingPositionLayoutSettledDtoPatterns on ReadingPositionLayoutSettledDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadingPositionLayoutSettledDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadingPositionLayoutSettledDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadingPositionLayoutSettledDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadingPositionLayoutSettledDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadingPositionLayoutSettledDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadingPositionLayoutSettledDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( double viewportWidth,  double viewportHeight)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadingPositionLayoutSettledDto() when $default != null:
return $default(_that.viewportWidth,_that.viewportHeight);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( double viewportWidth,  double viewportHeight)  $default,) {final _that = this;
switch (_that) {
case _ReadingPositionLayoutSettledDto():
return $default(_that.viewportWidth,_that.viewportHeight);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( double viewportWidth,  double viewportHeight)?  $default,) {final _that = this;
switch (_that) {
case _ReadingPositionLayoutSettledDto() when $default != null:
return $default(_that.viewportWidth,_that.viewportHeight);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReadingPositionLayoutSettledDto extends ReadingPositionLayoutSettledDto {
  const _ReadingPositionLayoutSettledDto({required this.viewportWidth, required this.viewportHeight}): super._();
  factory _ReadingPositionLayoutSettledDto.fromJson(Map<String, dynamic> json) => _$ReadingPositionLayoutSettledDtoFromJson(json);

@override final  double viewportWidth;
@override final  double viewportHeight;

/// Create a copy of ReadingPositionLayoutSettledDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadingPositionLayoutSettledDtoCopyWith<_ReadingPositionLayoutSettledDto> get copyWith => __$ReadingPositionLayoutSettledDtoCopyWithImpl<_ReadingPositionLayoutSettledDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReadingPositionLayoutSettledDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadingPositionLayoutSettledDto&&(identical(other.viewportWidth, viewportWidth) || other.viewportWidth == viewportWidth)&&(identical(other.viewportHeight, viewportHeight) || other.viewportHeight == viewportHeight));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,viewportWidth,viewportHeight);
}

@override
String toString() {
    return 'ReadingPositionLayoutSettledDto(viewportWidth: $viewportWidth, viewportHeight: $viewportHeight)';
}


}

/// @nodoc
abstract mixin class _$ReadingPositionLayoutSettledDtoCopyWith<$Res> implements $ReadingPositionLayoutSettledDtoCopyWith<$Res> {
  factory _$ReadingPositionLayoutSettledDtoCopyWith(_ReadingPositionLayoutSettledDto value, $Res Function(_ReadingPositionLayoutSettledDto) _then) = __$ReadingPositionLayoutSettledDtoCopyWithImpl;
@override @useResult
$Res call({
 double viewportWidth, double viewportHeight
});




}
/// @nodoc
class __$ReadingPositionLayoutSettledDtoCopyWithImpl<$Res>
    implements _$ReadingPositionLayoutSettledDtoCopyWith<$Res> {
  __$ReadingPositionLayoutSettledDtoCopyWithImpl(this._self, this._then);

  final _ReadingPositionLayoutSettledDto _self;
  final $Res Function(_ReadingPositionLayoutSettledDto) _then;

/// Create a copy of ReadingPositionLayoutSettledDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? viewportWidth = null,Object? viewportHeight = null,}) {
  return _then(_ReadingPositionLayoutSettledDto(
viewportWidth: null == viewportWidth ? _self.viewportWidth : viewportWidth // ignore: cast_nullable_to_non_nullable
as double,viewportHeight: null == viewportHeight ? _self.viewportHeight : viewportHeight // ignore: cast_nullable_to_non_nullable
as double,
  ));
}


}

// dart format on
