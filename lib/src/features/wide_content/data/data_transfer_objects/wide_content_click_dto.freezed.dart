// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'wide_content_click_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$WideContentClickDto {

/// Null when the message names no kind this package knows.
@WideContentKindConverter() WideContentKindEnum? get kind; String get markup;
/// Create a copy of WideContentClickDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$WideContentClickDtoCopyWith<WideContentClickDto> get copyWith => _$WideContentClickDtoCopyWithImpl<WideContentClickDto>(this as WideContentClickDto, _$identity);

  /// Serializes this WideContentClickDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as WideContentClickDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is WideContentClickDto&&(identical(other.kind, _this.kind) || other.kind == _this.kind)&&(identical(other.markup, _this.markup) || other.markup == _this.markup));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as WideContentClickDto;
  return Object.hash(runtimeType,_this.kind,_this.markup);
}

@override
String toString() {
  final _this = this as WideContentClickDto;
  return 'WideContentClickDto(kind: ${_this.kind}, markup: ${_this.markup})';
}


}

/// @nodoc
abstract mixin class $WideContentClickDtoCopyWith<$Res>  {
  factory $WideContentClickDtoCopyWith(WideContentClickDto value, $Res Function(WideContentClickDto) _then) = _$WideContentClickDtoCopyWithImpl;
@useResult
$Res call({
@WideContentKindConverter() WideContentKindEnum? kind, String markup
});




}
/// @nodoc
class _$WideContentClickDtoCopyWithImpl<$Res>
    implements $WideContentClickDtoCopyWith<$Res> {
  _$WideContentClickDtoCopyWithImpl(this._self, this._then);

  final WideContentClickDto _self;
  final $Res Function(WideContentClickDto) _then;

/// Create a copy of WideContentClickDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? kind = freezed,Object? markup = null,}) {
  return _then(WideContentClickDto(
kind: freezed == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as WideContentKindEnum?,markup: null == markup ? _self.markup : markup // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [WideContentClickDto].
extension WideContentClickDtoPatterns on WideContentClickDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _WideContentClickDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _WideContentClickDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _WideContentClickDto value)  $default,){
final _that = this;
switch (_that) {
case _WideContentClickDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _WideContentClickDto value)?  $default,){
final _that = this;
switch (_that) {
case _WideContentClickDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@WideContentKindConverter()  WideContentKindEnum? kind,  String markup)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _WideContentClickDto() when $default != null:
return $default(_that.kind,_that.markup);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@WideContentKindConverter()  WideContentKindEnum? kind,  String markup)  $default,) {final _that = this;
switch (_that) {
case _WideContentClickDto():
return $default(_that.kind,_that.markup);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@WideContentKindConverter()  WideContentKindEnum? kind,  String markup)?  $default,) {final _that = this;
switch (_that) {
case _WideContentClickDto() when $default != null:
return $default(_that.kind,_that.markup);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _WideContentClickDto extends WideContentClickDto {
  const _WideContentClickDto({@WideContentKindConverter() required this.kind, required this.markup}): super._();
  factory _WideContentClickDto.fromJson(Map<String, dynamic> json) => _$WideContentClickDtoFromJson(json);

/// Null when the message names no kind this package knows.
@override@WideContentKindConverter() final  WideContentKindEnum? kind;
@override final  String markup;

/// Create a copy of WideContentClickDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$WideContentClickDtoCopyWith<_WideContentClickDto> get copyWith => __$WideContentClickDtoCopyWithImpl<_WideContentClickDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$WideContentClickDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _WideContentClickDto&&(identical(other.kind, kind) || other.kind == kind)&&(identical(other.markup, markup) || other.markup == markup));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,kind,markup);
}

@override
String toString() {
    return 'WideContentClickDto(kind: $kind, markup: $markup)';
}


}

/// @nodoc
abstract mixin class _$WideContentClickDtoCopyWith<$Res> implements $WideContentClickDtoCopyWith<$Res> {
  factory _$WideContentClickDtoCopyWith(_WideContentClickDto value, $Res Function(_WideContentClickDto) _then) = __$WideContentClickDtoCopyWithImpl;
@override @useResult
$Res call({
@WideContentKindConverter() WideContentKindEnum? kind, String markup
});




}
/// @nodoc
class __$WideContentClickDtoCopyWithImpl<$Res>
    implements _$WideContentClickDtoCopyWith<$Res> {
  __$WideContentClickDtoCopyWithImpl(this._self, this._then);

  final _WideContentClickDto _self;
  final $Res Function(_WideContentClickDto) _then;

/// Create a copy of WideContentClickDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? kind = freezed,Object? markup = null,}) {
  return _then(_WideContentClickDto(
kind: freezed == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as WideContentKindEnum?,markup: null == markup ? _self.markup : markup // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
