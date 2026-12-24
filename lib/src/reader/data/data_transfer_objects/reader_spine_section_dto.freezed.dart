// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_spine_section_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderSpineSectionDto {

 String get href; bool get isLinear;
/// Create a copy of ReaderSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderSpineSectionDtoCopyWith<ReaderSpineSectionDto> get copyWith => _$ReaderSpineSectionDtoCopyWithImpl<ReaderSpineSectionDto>(this as ReaderSpineSectionDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderSpineSectionDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderSpineSectionDto&&(identical(other.href, _this.href) || other.href == _this.href)&&(identical(other.isLinear, _this.isLinear) || other.isLinear == _this.isLinear));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderSpineSectionDto;
  return Object.hash(runtimeType,_this.href,_this.isLinear);
}

@override
String toString() {
  final _this = this as ReaderSpineSectionDto;
  return 'ReaderSpineSectionDto(href: ${_this.href}, isLinear: ${_this.isLinear})';
}


}

/// @nodoc
abstract mixin class $ReaderSpineSectionDtoCopyWith<$Res>  {
  factory $ReaderSpineSectionDtoCopyWith(ReaderSpineSectionDto value, $Res Function(ReaderSpineSectionDto) _then) = _$ReaderSpineSectionDtoCopyWithImpl;
@useResult
$Res call({
 String href, bool isLinear
});




}
/// @nodoc
class _$ReaderSpineSectionDtoCopyWithImpl<$Res>
    implements $ReaderSpineSectionDtoCopyWith<$Res> {
  _$ReaderSpineSectionDtoCopyWithImpl(this._self, this._then);

  final ReaderSpineSectionDto _self;
  final $Res Function(ReaderSpineSectionDto) _then;

/// Create a copy of ReaderSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? href = null,Object? isLinear = null,}) {
  return _then(ReaderSpineSectionDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isLinear: null == isLinear ? _self.isLinear : isLinear // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderSpineSectionDto].
extension ReaderSpineSectionDtoPatterns on ReaderSpineSectionDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderSpineSectionDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderSpineSectionDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderSpineSectionDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderSpineSectionDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderSpineSectionDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderSpineSectionDto() when $default != null:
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
case _ReaderSpineSectionDto() when $default != null:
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
case _ReaderSpineSectionDto():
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
case _ReaderSpineSectionDto() when $default != null:
return $default(_that.href,_that.isLinear);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderSpineSectionDto extends ReaderSpineSectionDto {
  const _ReaderSpineSectionDto({required this.href, required this.isLinear}): super._();
  factory _ReaderSpineSectionDto.fromJson(Map<String, dynamic> json) => _$ReaderSpineSectionDtoFromJson(json);

@override final  String href;
@override final  bool isLinear;

/// Create a copy of ReaderSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderSpineSectionDtoCopyWith<_ReaderSpineSectionDto> get copyWith => __$ReaderSpineSectionDtoCopyWithImpl<_ReaderSpineSectionDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderSpineSectionDto&&(identical(other.href, href) || other.href == href)&&(identical(other.isLinear, isLinear) || other.isLinear == isLinear));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,href,isLinear);
}

@override
String toString() {
    return 'ReaderSpineSectionDto(href: $href, isLinear: $isLinear)';
}


}

/// @nodoc
abstract mixin class _$ReaderSpineSectionDtoCopyWith<$Res> implements $ReaderSpineSectionDtoCopyWith<$Res> {
  factory _$ReaderSpineSectionDtoCopyWith(_ReaderSpineSectionDto value, $Res Function(_ReaderSpineSectionDto) _then) = __$ReaderSpineSectionDtoCopyWithImpl;
@override @useResult
$Res call({
 String href, bool isLinear
});




}
/// @nodoc
class __$ReaderSpineSectionDtoCopyWithImpl<$Res>
    implements _$ReaderSpineSectionDtoCopyWith<$Res> {
  __$ReaderSpineSectionDtoCopyWithImpl(this._self, this._then);

  final _ReaderSpineSectionDto _self;
  final $Res Function(_ReaderSpineSectionDto) _then;

/// Create a copy of ReaderSpineSectionDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? href = null,Object? isLinear = null,}) {
  return _then(_ReaderSpineSectionDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isLinear: null == isLinear ? _self.isLinear : isLinear // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
