// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'lookup_word_sentence_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$LookupWordSentenceDto {

 String get text; int get wordStart; int get wordLength;
/// Create a copy of LookupWordSentenceDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$LookupWordSentenceDtoCopyWith<LookupWordSentenceDto> get copyWith => _$LookupWordSentenceDtoCopyWithImpl<LookupWordSentenceDto>(this as LookupWordSentenceDto, _$identity);

  /// Serializes this LookupWordSentenceDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as LookupWordSentenceDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is LookupWordSentenceDto&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.wordStart, _this.wordStart) || other.wordStart == _this.wordStart)&&(identical(other.wordLength, _this.wordLength) || other.wordLength == _this.wordLength));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as LookupWordSentenceDto;
  return Object.hash(runtimeType,_this.text,_this.wordStart,_this.wordLength);
}

@override
String toString() {
  final _this = this as LookupWordSentenceDto;
  return 'LookupWordSentenceDto(text: ${_this.text}, wordStart: ${_this.wordStart}, wordLength: ${_this.wordLength})';
}


}

/// @nodoc
abstract mixin class $LookupWordSentenceDtoCopyWith<$Res>  {
  factory $LookupWordSentenceDtoCopyWith(LookupWordSentenceDto value, $Res Function(LookupWordSentenceDto) _then) = _$LookupWordSentenceDtoCopyWithImpl;
@useResult
$Res call({
 String text, int wordStart, int wordLength
});




}
/// @nodoc
class _$LookupWordSentenceDtoCopyWithImpl<$Res>
    implements $LookupWordSentenceDtoCopyWith<$Res> {
  _$LookupWordSentenceDtoCopyWithImpl(this._self, this._then);

  final LookupWordSentenceDto _self;
  final $Res Function(LookupWordSentenceDto) _then;

/// Create a copy of LookupWordSentenceDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? text = null,Object? wordStart = null,Object? wordLength = null,}) {
  return _then(LookupWordSentenceDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,wordStart: null == wordStart ? _self.wordStart : wordStart // ignore: cast_nullable_to_non_nullable
as int,wordLength: null == wordLength ? _self.wordLength : wordLength // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [LookupWordSentenceDto].
extension LookupWordSentenceDtoPatterns on LookupWordSentenceDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _LookupWordSentenceDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _LookupWordSentenceDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _LookupWordSentenceDto value)  $default,){
final _that = this;
switch (_that) {
case _LookupWordSentenceDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _LookupWordSentenceDto value)?  $default,){
final _that = this;
switch (_that) {
case _LookupWordSentenceDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String text,  int wordStart,  int wordLength)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _LookupWordSentenceDto() when $default != null:
return $default(_that.text,_that.wordStart,_that.wordLength);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String text,  int wordStart,  int wordLength)  $default,) {final _that = this;
switch (_that) {
case _LookupWordSentenceDto():
return $default(_that.text,_that.wordStart,_that.wordLength);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String text,  int wordStart,  int wordLength)?  $default,) {final _that = this;
switch (_that) {
case _LookupWordSentenceDto() when $default != null:
return $default(_that.text,_that.wordStart,_that.wordLength);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _LookupWordSentenceDto extends LookupWordSentenceDto {
  const _LookupWordSentenceDto({required this.text, required this.wordStart, required this.wordLength}): super._();
  factory _LookupWordSentenceDto.fromJson(Map<String, dynamic> json) => _$LookupWordSentenceDtoFromJson(json);

@override final  String text;
@override final  int wordStart;
@override final  int wordLength;

/// Create a copy of LookupWordSentenceDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$LookupWordSentenceDtoCopyWith<_LookupWordSentenceDto> get copyWith => __$LookupWordSentenceDtoCopyWithImpl<_LookupWordSentenceDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$LookupWordSentenceDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _LookupWordSentenceDto&&(identical(other.text, text) || other.text == text)&&(identical(other.wordStart, wordStart) || other.wordStart == wordStart)&&(identical(other.wordLength, wordLength) || other.wordLength == wordLength));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,text,wordStart,wordLength);
}

@override
String toString() {
    return 'LookupWordSentenceDto(text: $text, wordStart: $wordStart, wordLength: $wordLength)';
}


}

/// @nodoc
abstract mixin class _$LookupWordSentenceDtoCopyWith<$Res> implements $LookupWordSentenceDtoCopyWith<$Res> {
  factory _$LookupWordSentenceDtoCopyWith(_LookupWordSentenceDto value, $Res Function(_LookupWordSentenceDto) _then) = __$LookupWordSentenceDtoCopyWithImpl;
@override @useResult
$Res call({
 String text, int wordStart, int wordLength
});




}
/// @nodoc
class __$LookupWordSentenceDtoCopyWithImpl<$Res>
    implements _$LookupWordSentenceDtoCopyWith<$Res> {
  __$LookupWordSentenceDtoCopyWithImpl(this._self, this._then);

  final _LookupWordSentenceDto _self;
  final $Res Function(_LookupWordSentenceDto) _then;

/// Create a copy of LookupWordSentenceDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? text = null,Object? wordStart = null,Object? wordLength = null,}) {
  return _then(_LookupWordSentenceDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,wordStart: null == wordStart ? _self.wordStart : wordStart // ignore: cast_nullable_to_non_nullable
as int,wordLength: null == wordLength ? _self.wordLength : wordLength // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
