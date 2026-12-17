// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_sentence_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderReadAloudSentenceDto {

 String get text; String get startCfi; String get endCfi;
/// Create a copy of ReaderReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudSentenceDtoCopyWith<ReaderReadAloudSentenceDto> get copyWith => _$ReaderReadAloudSentenceDtoCopyWithImpl<ReaderReadAloudSentenceDto>(this as ReaderReadAloudSentenceDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudSentenceDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudSentenceDto&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudSentenceDto;
  return Object.hash(runtimeType,_this.text,_this.startCfi,_this.endCfi);
}

@override
String toString() {
  final _this = this as ReaderReadAloudSentenceDto;
  return 'ReaderReadAloudSentenceDto(text: ${_this.text}, startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudSentenceDtoCopyWith<$Res>  {
  factory $ReaderReadAloudSentenceDtoCopyWith(ReaderReadAloudSentenceDto value, $Res Function(ReaderReadAloudSentenceDto) _then) = _$ReaderReadAloudSentenceDtoCopyWithImpl;
@useResult
$Res call({
 String text, String startCfi, String endCfi
});




}
/// @nodoc
class _$ReaderReadAloudSentenceDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudSentenceDtoCopyWith<$Res> {
  _$ReaderReadAloudSentenceDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudSentenceDto _self;
  final $Res Function(ReaderReadAloudSentenceDto) _then;

/// Create a copy of ReaderReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? text = null,Object? startCfi = null,Object? endCfi = null,}) {
  return _then(ReaderReadAloudSentenceDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudSentenceDto].
extension ReaderReadAloudSentenceDtoPatterns on ReaderReadAloudSentenceDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudSentenceDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudSentenceDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudSentenceDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String text,  String startCfi,  String endCfi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceDto() when $default != null:
return $default(_that.text,_that.startCfi,_that.endCfi);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String text,  String startCfi,  String endCfi)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceDto():
return $default(_that.text,_that.startCfi,_that.endCfi);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String text,  String startCfi,  String endCfi)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceDto() when $default != null:
return $default(_that.text,_that.startCfi,_that.endCfi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderReadAloudSentenceDto extends ReaderReadAloudSentenceDto {
  const _ReaderReadAloudSentenceDto({required this.text, required this.startCfi, required this.endCfi}): super._();
  factory _ReaderReadAloudSentenceDto.fromJson(Map<String, dynamic> json) => _$ReaderReadAloudSentenceDtoFromJson(json);

@override final  String text;
@override final  String startCfi;
@override final  String endCfi;

/// Create a copy of ReaderReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudSentenceDtoCopyWith<_ReaderReadAloudSentenceDto> get copyWith => __$ReaderReadAloudSentenceDtoCopyWithImpl<_ReaderReadAloudSentenceDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudSentenceDto&&(identical(other.text, text) || other.text == text)&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,text,startCfi,endCfi);
}

@override
String toString() {
    return 'ReaderReadAloudSentenceDto(text: $text, startCfi: $startCfi, endCfi: $endCfi)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudSentenceDtoCopyWith<$Res> implements $ReaderReadAloudSentenceDtoCopyWith<$Res> {
  factory _$ReaderReadAloudSentenceDtoCopyWith(_ReaderReadAloudSentenceDto value, $Res Function(_ReaderReadAloudSentenceDto) _then) = __$ReaderReadAloudSentenceDtoCopyWithImpl;
@override @useResult
$Res call({
 String text, String startCfi, String endCfi
});




}
/// @nodoc
class __$ReaderReadAloudSentenceDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudSentenceDtoCopyWith<$Res> {
  __$ReaderReadAloudSentenceDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudSentenceDto _self;
  final $Res Function(_ReaderReadAloudSentenceDto) _then;

/// Create a copy of ReaderReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? text = null,Object? startCfi = null,Object? endCfi = null,}) {
  return _then(_ReaderReadAloudSentenceDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
