// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_footnote_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderFootnoteDataDto {

 String get text; String get href; bool get isTargetOnPage;
/// Create a copy of ReaderFootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderFootnoteDataDtoCopyWith<ReaderFootnoteDataDto> get copyWith => _$ReaderFootnoteDataDtoCopyWithImpl<ReaderFootnoteDataDto>(this as ReaderFootnoteDataDto, _$identity);

  /// Serializes this ReaderFootnoteDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderFootnoteDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderFootnoteDataDto&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.href, _this.href) || other.href == _this.href)&&(identical(other.isTargetOnPage, _this.isTargetOnPage) || other.isTargetOnPage == _this.isTargetOnPage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderFootnoteDataDto;
  return Object.hash(runtimeType,_this.text,_this.href,_this.isTargetOnPage);
}

@override
String toString() {
  final _this = this as ReaderFootnoteDataDto;
  return 'ReaderFootnoteDataDto(text: ${_this.text}, href: ${_this.href}, isTargetOnPage: ${_this.isTargetOnPage})';
}


}

/// @nodoc
abstract mixin class $ReaderFootnoteDataDtoCopyWith<$Res>  {
  factory $ReaderFootnoteDataDtoCopyWith(ReaderFootnoteDataDto value, $Res Function(ReaderFootnoteDataDto) _then) = _$ReaderFootnoteDataDtoCopyWithImpl;
@useResult
$Res call({
 String text, String href, bool isTargetOnPage
});




}
/// @nodoc
class _$ReaderFootnoteDataDtoCopyWithImpl<$Res>
    implements $ReaderFootnoteDataDtoCopyWith<$Res> {
  _$ReaderFootnoteDataDtoCopyWithImpl(this._self, this._then);

  final ReaderFootnoteDataDto _self;
  final $Res Function(ReaderFootnoteDataDto) _then;

/// Create a copy of ReaderFootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? text = null,Object? href = null,Object? isTargetOnPage = null,}) {
  return _then(ReaderFootnoteDataDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isTargetOnPage: null == isTargetOnPage ? _self.isTargetOnPage : isTargetOnPage // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderFootnoteDataDto].
extension ReaderFootnoteDataDtoPatterns on ReaderFootnoteDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderFootnoteDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderFootnoteDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderFootnoteDataDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderFootnoteDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderFootnoteDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderFootnoteDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String text,  String href,  bool isTargetOnPage)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderFootnoteDataDto() when $default != null:
return $default(_that.text,_that.href,_that.isTargetOnPage);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String text,  String href,  bool isTargetOnPage)  $default,) {final _that = this;
switch (_that) {
case _ReaderFootnoteDataDto():
return $default(_that.text,_that.href,_that.isTargetOnPage);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String text,  String href,  bool isTargetOnPage)?  $default,) {final _that = this;
switch (_that) {
case _ReaderFootnoteDataDto() when $default != null:
return $default(_that.text,_that.href,_that.isTargetOnPage);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReaderFootnoteDataDto extends ReaderFootnoteDataDto {
  const _ReaderFootnoteDataDto({required this.text, required this.href, required this.isTargetOnPage}): super._();
  factory _ReaderFootnoteDataDto.fromJson(Map<String, dynamic> json) => _$ReaderFootnoteDataDtoFromJson(json);

@override final  String text;
@override final  String href;
@override final  bool isTargetOnPage;

/// Create a copy of ReaderFootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderFootnoteDataDtoCopyWith<_ReaderFootnoteDataDto> get copyWith => __$ReaderFootnoteDataDtoCopyWithImpl<_ReaderFootnoteDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderFootnoteDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderFootnoteDataDto&&(identical(other.text, text) || other.text == text)&&(identical(other.href, href) || other.href == href)&&(identical(other.isTargetOnPage, isTargetOnPage) || other.isTargetOnPage == isTargetOnPage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,text,href,isTargetOnPage);
}

@override
String toString() {
    return 'ReaderFootnoteDataDto(text: $text, href: $href, isTargetOnPage: $isTargetOnPage)';
}


}

/// @nodoc
abstract mixin class _$ReaderFootnoteDataDtoCopyWith<$Res> implements $ReaderFootnoteDataDtoCopyWith<$Res> {
  factory _$ReaderFootnoteDataDtoCopyWith(_ReaderFootnoteDataDto value, $Res Function(_ReaderFootnoteDataDto) _then) = __$ReaderFootnoteDataDtoCopyWithImpl;
@override @useResult
$Res call({
 String text, String href, bool isTargetOnPage
});




}
/// @nodoc
class __$ReaderFootnoteDataDtoCopyWithImpl<$Res>
    implements _$ReaderFootnoteDataDtoCopyWith<$Res> {
  __$ReaderFootnoteDataDtoCopyWithImpl(this._self, this._then);

  final _ReaderFootnoteDataDto _self;
  final $Res Function(_ReaderFootnoteDataDto) _then;

/// Create a copy of ReaderFootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? text = null,Object? href = null,Object? isTargetOnPage = null,}) {
  return _then(_ReaderFootnoteDataDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isTargetOnPage: null == isTargetOnPage ? _self.isTargetOnPage : isTargetOnPage // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
