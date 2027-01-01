// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'screen_reader_piece_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ScreenReaderPieceDto {

 String get key;/// Null when the message names no kind this package knows.
@ScreenReaderPieceKindConverter() ScreenReaderPieceKindEnum? get kind; String get text; String get language; double get left; double get top; double get width; double get height;
/// Create a copy of ScreenReaderPieceDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ScreenReaderPieceDtoCopyWith<ScreenReaderPieceDto> get copyWith => _$ScreenReaderPieceDtoCopyWithImpl<ScreenReaderPieceDto>(this as ScreenReaderPieceDto, _$identity);

  /// Serializes this ScreenReaderPieceDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ScreenReaderPieceDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ScreenReaderPieceDto&&(identical(other.key, _this.key) || other.key == _this.key)&&(identical(other.kind, _this.kind) || other.kind == _this.kind)&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.language, _this.language) || other.language == _this.language)&&(identical(other.left, _this.left) || other.left == _this.left)&&(identical(other.top, _this.top) || other.top == _this.top)&&(identical(other.width, _this.width) || other.width == _this.width)&&(identical(other.height, _this.height) || other.height == _this.height));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ScreenReaderPieceDto;
  return Object.hash(runtimeType,_this.key,_this.kind,_this.text,_this.language,_this.left,_this.top,_this.width,_this.height);
}

@override
String toString() {
  final _this = this as ScreenReaderPieceDto;
  return 'ScreenReaderPieceDto(key: ${_this.key}, kind: ${_this.kind}, text: ${_this.text}, language: ${_this.language}, left: ${_this.left}, top: ${_this.top}, width: ${_this.width}, height: ${_this.height})';
}


}

/// @nodoc
abstract mixin class $ScreenReaderPieceDtoCopyWith<$Res>  {
  factory $ScreenReaderPieceDtoCopyWith(ScreenReaderPieceDto value, $Res Function(ScreenReaderPieceDto) _then) = _$ScreenReaderPieceDtoCopyWithImpl;
@useResult
$Res call({
 String key,@ScreenReaderPieceKindConverter() ScreenReaderPieceKindEnum? kind, String text, String language, double left, double top, double width, double height
});




}
/// @nodoc
class _$ScreenReaderPieceDtoCopyWithImpl<$Res>
    implements $ScreenReaderPieceDtoCopyWith<$Res> {
  _$ScreenReaderPieceDtoCopyWithImpl(this._self, this._then);

  final ScreenReaderPieceDto _self;
  final $Res Function(ScreenReaderPieceDto) _then;

/// Create a copy of ScreenReaderPieceDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? key = null,Object? kind = freezed,Object? text = null,Object? language = null,Object? left = null,Object? top = null,Object? width = null,Object? height = null,}) {
  return _then(ScreenReaderPieceDto(
key: null == key ? _self.key : key // ignore: cast_nullable_to_non_nullable
as String,kind: freezed == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as ScreenReaderPieceKindEnum?,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as String,left: null == left ? _self.left : left // ignore: cast_nullable_to_non_nullable
as double,top: null == top ? _self.top : top // ignore: cast_nullable_to_non_nullable
as double,width: null == width ? _self.width : width // ignore: cast_nullable_to_non_nullable
as double,height: null == height ? _self.height : height // ignore: cast_nullable_to_non_nullable
as double,
  ));
}

}


/// Adds pattern-matching-related methods to [ScreenReaderPieceDto].
extension ScreenReaderPieceDtoPatterns on ScreenReaderPieceDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ScreenReaderPieceDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ScreenReaderPieceDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ScreenReaderPieceDto value)  $default,){
final _that = this;
switch (_that) {
case _ScreenReaderPieceDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ScreenReaderPieceDto value)?  $default,){
final _that = this;
switch (_that) {
case _ScreenReaderPieceDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String key, @ScreenReaderPieceKindConverter()  ScreenReaderPieceKindEnum? kind,  String text,  String language,  double left,  double top,  double width,  double height)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ScreenReaderPieceDto() when $default != null:
return $default(_that.key,_that.kind,_that.text,_that.language,_that.left,_that.top,_that.width,_that.height);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String key, @ScreenReaderPieceKindConverter()  ScreenReaderPieceKindEnum? kind,  String text,  String language,  double left,  double top,  double width,  double height)  $default,) {final _that = this;
switch (_that) {
case _ScreenReaderPieceDto():
return $default(_that.key,_that.kind,_that.text,_that.language,_that.left,_that.top,_that.width,_that.height);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String key, @ScreenReaderPieceKindConverter()  ScreenReaderPieceKindEnum? kind,  String text,  String language,  double left,  double top,  double width,  double height)?  $default,) {final _that = this;
switch (_that) {
case _ScreenReaderPieceDto() when $default != null:
return $default(_that.key,_that.kind,_that.text,_that.language,_that.left,_that.top,_that.width,_that.height);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ScreenReaderPieceDto extends ScreenReaderPieceDto {
  const _ScreenReaderPieceDto({required this.key, @ScreenReaderPieceKindConverter() required this.kind, required this.text, required this.language, required this.left, required this.top, required this.width, required this.height}): super._();
  factory _ScreenReaderPieceDto.fromJson(Map<String, dynamic> json) => _$ScreenReaderPieceDtoFromJson(json);

@override final  String key;
/// Null when the message names no kind this package knows.
@override@ScreenReaderPieceKindConverter() final  ScreenReaderPieceKindEnum? kind;
@override final  String text;
@override final  String language;
@override final  double left;
@override final  double top;
@override final  double width;
@override final  double height;

/// Create a copy of ScreenReaderPieceDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ScreenReaderPieceDtoCopyWith<_ScreenReaderPieceDto> get copyWith => __$ScreenReaderPieceDtoCopyWithImpl<_ScreenReaderPieceDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ScreenReaderPieceDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ScreenReaderPieceDto&&(identical(other.key, key) || other.key == key)&&(identical(other.kind, kind) || other.kind == kind)&&(identical(other.text, text) || other.text == text)&&(identical(other.language, language) || other.language == language)&&(identical(other.left, left) || other.left == left)&&(identical(other.top, top) || other.top == top)&&(identical(other.width, width) || other.width == width)&&(identical(other.height, height) || other.height == height));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,key,kind,text,language,left,top,width,height);
}

@override
String toString() {
    return 'ScreenReaderPieceDto(key: $key, kind: $kind, text: $text, language: $language, left: $left, top: $top, width: $width, height: $height)';
}


}

/// @nodoc
abstract mixin class _$ScreenReaderPieceDtoCopyWith<$Res> implements $ScreenReaderPieceDtoCopyWith<$Res> {
  factory _$ScreenReaderPieceDtoCopyWith(_ScreenReaderPieceDto value, $Res Function(_ScreenReaderPieceDto) _then) = __$ScreenReaderPieceDtoCopyWithImpl;
@override @useResult
$Res call({
 String key,@ScreenReaderPieceKindConverter() ScreenReaderPieceKindEnum? kind, String text, String language, double left, double top, double width, double height
});




}
/// @nodoc
class __$ScreenReaderPieceDtoCopyWithImpl<$Res>
    implements _$ScreenReaderPieceDtoCopyWith<$Res> {
  __$ScreenReaderPieceDtoCopyWithImpl(this._self, this._then);

  final _ScreenReaderPieceDto _self;
  final $Res Function(_ScreenReaderPieceDto) _then;

/// Create a copy of ScreenReaderPieceDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? key = null,Object? kind = freezed,Object? text = null,Object? language = null,Object? left = null,Object? top = null,Object? width = null,Object? height = null,}) {
  return _then(_ScreenReaderPieceDto(
key: null == key ? _self.key : key // ignore: cast_nullable_to_non_nullable
as String,kind: freezed == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as ScreenReaderPieceKindEnum?,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as String,left: null == left ? _self.left : left // ignore: cast_nullable_to_non_nullable
as double,top: null == top ? _self.top : top // ignore: cast_nullable_to_non_nullable
as double,width: null == width ? _self.width : width // ignore: cast_nullable_to_non_nullable
as double,height: null == height ? _self.height : height // ignore: cast_nullable_to_non_nullable
as double,
  ));
}


}

// dart format on
