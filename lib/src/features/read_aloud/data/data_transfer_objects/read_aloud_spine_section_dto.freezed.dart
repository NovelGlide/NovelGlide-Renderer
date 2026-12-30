// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_spine_section_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudSpineSectionDto {

 String get href; bool get isLinear;
/// Create a copy of ReadAloudSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudSpineSectionDtoCopyWith<ReadAloudSpineSectionDto> get copyWith => _$ReadAloudSpineSectionDtoCopyWithImpl<ReadAloudSpineSectionDto>(this as ReadAloudSpineSectionDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudSpineSectionDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudSpineSectionDto&&(identical(other.href, _this.href) || other.href == _this.href)&&(identical(other.isLinear, _this.isLinear) || other.isLinear == _this.isLinear));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudSpineSectionDto;
  return Object.hash(runtimeType,_this.href,_this.isLinear);
}

@override
String toString() {
  final _this = this as ReadAloudSpineSectionDto;
  return 'ReadAloudSpineSectionDto(href: ${_this.href}, isLinear: ${_this.isLinear})';
}


}

/// @nodoc
abstract mixin class $ReadAloudSpineSectionDtoCopyWith<$Res>  {
  factory $ReadAloudSpineSectionDtoCopyWith(ReadAloudSpineSectionDto value, $Res Function(ReadAloudSpineSectionDto) _then) = _$ReadAloudSpineSectionDtoCopyWithImpl;
@useResult
$Res call({
 String href, bool isLinear
});




}
/// @nodoc
class _$ReadAloudSpineSectionDtoCopyWithImpl<$Res>
    implements $ReadAloudSpineSectionDtoCopyWith<$Res> {
  _$ReadAloudSpineSectionDtoCopyWithImpl(this._self, this._then);

  final ReadAloudSpineSectionDto _self;
  final $Res Function(ReadAloudSpineSectionDto) _then;

/// Create a copy of ReadAloudSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? href = null,Object? isLinear = null,}) {
  return _then(ReadAloudSpineSectionDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isLinear: null == isLinear ? _self.isLinear : isLinear // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudSpineSectionDto].
extension ReadAloudSpineSectionDtoPatterns on ReadAloudSpineSectionDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudSpineSectionDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudSpineSectionDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudSpineSectionDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSpineSectionDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudSpineSectionDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSpineSectionDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String href,  bool isLinear)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudSpineSectionDto() when $default != null:
return $default(_that.href,_that.isLinear);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String href,  bool isLinear)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSpineSectionDto():
return $default(_that.href,_that.isLinear);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String href,  bool isLinear)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSpineSectionDto() when $default != null:
return $default(_that.href,_that.isLinear);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudSpineSectionDto extends ReadAloudSpineSectionDto {
  const _ReadAloudSpineSectionDto({required this.href, required this.isLinear}): super._();
  factory _ReadAloudSpineSectionDto.fromJson(Map<String, dynamic> json) => _$ReadAloudSpineSectionDtoFromJson(json);

@override final  String href;
@override final  bool isLinear;

/// Create a copy of ReadAloudSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudSpineSectionDtoCopyWith<_ReadAloudSpineSectionDto> get copyWith => __$ReadAloudSpineSectionDtoCopyWithImpl<_ReadAloudSpineSectionDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudSpineSectionDto&&(identical(other.href, href) || other.href == href)&&(identical(other.isLinear, isLinear) || other.isLinear == isLinear));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,href,isLinear);
}

@override
String toString() {
    return 'ReadAloudSpineSectionDto(href: $href, isLinear: $isLinear)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudSpineSectionDtoCopyWith<$Res> implements $ReadAloudSpineSectionDtoCopyWith<$Res> {
  factory _$ReadAloudSpineSectionDtoCopyWith(_ReadAloudSpineSectionDto value, $Res Function(_ReadAloudSpineSectionDto) _then) = __$ReadAloudSpineSectionDtoCopyWithImpl;
@override @useResult
$Res call({
 String href, bool isLinear
});




}
/// @nodoc
class __$ReadAloudSpineSectionDtoCopyWithImpl<$Res>
    implements _$ReadAloudSpineSectionDtoCopyWith<$Res> {
  __$ReadAloudSpineSectionDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudSpineSectionDto _self;
  final $Res Function(_ReadAloudSpineSectionDto) _then;

/// Create a copy of ReadAloudSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? href = null,Object? isLinear = null,}) {
  return _then(_ReadAloudSpineSectionDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isLinear: null == isLinear ? _self.isLinear : isLinear // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
