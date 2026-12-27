// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_highlight_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderHighlightDto {

 String get id; String get cfi; String get endCfi; String get color;@ReaderHighlightStyleConverter() HighlightStyle get style;
/// Create a copy of ReaderHighlightDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderHighlightDtoCopyWith<ReaderHighlightDto> get copyWith => _$ReaderHighlightDtoCopyWithImpl<ReaderHighlightDto>(this as ReaderHighlightDto, _$identity);

  /// Serializes this ReaderHighlightDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderHighlightDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderHighlightDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.color, _this.color) || other.color == _this.color)&&(identical(other.style, _this.style) || other.style == _this.style));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderHighlightDto;
  return Object.hash(runtimeType,_this.id,_this.cfi,_this.endCfi,_this.color,_this.style);
}

@override
String toString() {
  final _this = this as ReaderHighlightDto;
  return 'ReaderHighlightDto(id: ${_this.id}, cfi: ${_this.cfi}, endCfi: ${_this.endCfi}, color: ${_this.color}, style: ${_this.style})';
}


}

/// @nodoc
abstract mixin class $ReaderHighlightDtoCopyWith<$Res>  {
  factory $ReaderHighlightDtoCopyWith(ReaderHighlightDto value, $Res Function(ReaderHighlightDto) _then) = _$ReaderHighlightDtoCopyWithImpl;
@useResult
$Res call({
 String id, String cfi, String endCfi, String color,@ReaderHighlightStyleConverter() HighlightStyle style
});




}
/// @nodoc
class _$ReaderHighlightDtoCopyWithImpl<$Res>
    implements $ReaderHighlightDtoCopyWith<$Res> {
  _$ReaderHighlightDtoCopyWithImpl(this._self, this._then);

  final ReaderHighlightDto _self;
  final $Res Function(ReaderHighlightDto) _then;

/// Create a copy of ReaderHighlightDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? cfi = null,Object? endCfi = null,Object? color = null,Object? style = null,}) {
  return _then(ReaderHighlightDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,color: null == color ? _self.color : color // ignore: cast_nullable_to_non_nullable
as String,style: null == style ? _self.style : style // ignore: cast_nullable_to_non_nullable
as HighlightStyle,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderHighlightDto].
extension ReaderHighlightDtoPatterns on ReaderHighlightDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderHighlightDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderHighlightDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderHighlightDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderHighlightDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderHighlightDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderHighlightDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String cfi,  String endCfi,  String color, @ReaderHighlightStyleConverter()  HighlightStyle style)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderHighlightDto() when $default != null:
return $default(_that.id,_that.cfi,_that.endCfi,_that.color,_that.style);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String cfi,  String endCfi,  String color, @ReaderHighlightStyleConverter()  HighlightStyle style)  $default,) {final _that = this;
switch (_that) {
case _ReaderHighlightDto():
return $default(_that.id,_that.cfi,_that.endCfi,_that.color,_that.style);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String cfi,  String endCfi,  String color, @ReaderHighlightStyleConverter()  HighlightStyle style)?  $default,) {final _that = this;
switch (_that) {
case _ReaderHighlightDto() when $default != null:
return $default(_that.id,_that.cfi,_that.endCfi,_that.color,_that.style);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderHighlightDto implements ReaderHighlightDto {
  const _ReaderHighlightDto({required this.id, required this.cfi, required this.endCfi, required this.color, @ReaderHighlightStyleConverter() required this.style});
  

@override final  String id;
@override final  String cfi;
@override final  String endCfi;
@override final  String color;
@override@ReaderHighlightStyleConverter() final  HighlightStyle style;

/// Create a copy of ReaderHighlightDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderHighlightDtoCopyWith<_ReaderHighlightDto> get copyWith => __$ReaderHighlightDtoCopyWithImpl<_ReaderHighlightDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderHighlightDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderHighlightDto&&(identical(other.id, id) || other.id == id)&&(identical(other.cfi, cfi) || other.cfi == cfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.color, color) || other.color == color)&&(identical(other.style, style) || other.style == style));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,cfi,endCfi,color,style);
}

@override
String toString() {
    return 'ReaderHighlightDto(id: $id, cfi: $cfi, endCfi: $endCfi, color: $color, style: $style)';
}


}

/// @nodoc
abstract mixin class _$ReaderHighlightDtoCopyWith<$Res> implements $ReaderHighlightDtoCopyWith<$Res> {
  factory _$ReaderHighlightDtoCopyWith(_ReaderHighlightDto value, $Res Function(_ReaderHighlightDto) _then) = __$ReaderHighlightDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String cfi, String endCfi, String color,@ReaderHighlightStyleConverter() HighlightStyle style
});




}
/// @nodoc
class __$ReaderHighlightDtoCopyWithImpl<$Res>
    implements _$ReaderHighlightDtoCopyWith<$Res> {
  __$ReaderHighlightDtoCopyWithImpl(this._self, this._then);

  final _ReaderHighlightDto _self;
  final $Res Function(_ReaderHighlightDto) _then;

/// Create a copy of ReaderHighlightDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? cfi = null,Object? endCfi = null,Object? color = null,Object? style = null,}) {
  return _then(_ReaderHighlightDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,color: null == color ? _self.color : color // ignore: cast_nullable_to_non_nullable
as String,style: null == style ? _self.style : style // ignore: cast_nullable_to_non_nullable
as HighlightStyle,
  ));
}


}

// dart format on
