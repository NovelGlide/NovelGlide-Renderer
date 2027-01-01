// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_sentence_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudSentenceDto {

 String get text; String get startCfi; String get endCfi; List<ReadAloudReadingDto> get readings;
/// Create a copy of ReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudSentenceDtoCopyWith<ReadAloudSentenceDto> get copyWith => _$ReadAloudSentenceDtoCopyWithImpl<ReadAloudSentenceDto>(this as ReadAloudSentenceDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudSentenceDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudSentenceDto&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&const DeepCollectionEquality().equals(other.readings, _this.readings));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudSentenceDto;
  return Object.hash(runtimeType,_this.text,_this.startCfi,_this.endCfi,const DeepCollectionEquality().hash(_this.readings));
}

@override
String toString() {
  final _this = this as ReadAloudSentenceDto;
  return 'ReadAloudSentenceDto(text: ${_this.text}, startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, readings: ${_this.readings})';
}


}

/// @nodoc
abstract mixin class $ReadAloudSentenceDtoCopyWith<$Res>  {
  factory $ReadAloudSentenceDtoCopyWith(ReadAloudSentenceDto value, $Res Function(ReadAloudSentenceDto) _then) = _$ReadAloudSentenceDtoCopyWithImpl;
@useResult
$Res call({
 String text, String startCfi, String endCfi, List<ReadAloudReadingDto> readings
});




}
/// @nodoc
class _$ReadAloudSentenceDtoCopyWithImpl<$Res>
    implements $ReadAloudSentenceDtoCopyWith<$Res> {
  _$ReadAloudSentenceDtoCopyWithImpl(this._self, this._then);

  final ReadAloudSentenceDto _self;
  final $Res Function(ReadAloudSentenceDto) _then;

/// Create a copy of ReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? text = null,Object? startCfi = null,Object? endCfi = null,Object? readings = null,}) {
  return _then(ReadAloudSentenceDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,readings: null == readings ? _self.readings : readings // ignore: cast_nullable_to_non_nullable
as List<ReadAloudReadingDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudSentenceDto].
extension ReadAloudSentenceDtoPatterns on ReadAloudSentenceDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudSentenceDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudSentenceDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudSentenceDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentenceDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudSentenceDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentenceDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String text,  String startCfi,  String endCfi,  List<ReadAloudReadingDto> readings)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudSentenceDto() when $default != null:
return $default(_that.text,_that.startCfi,_that.endCfi,_that.readings);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String text,  String startCfi,  String endCfi,  List<ReadAloudReadingDto> readings)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentenceDto():
return $default(_that.text,_that.startCfi,_that.endCfi,_that.readings);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String text,  String startCfi,  String endCfi,  List<ReadAloudReadingDto> readings)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentenceDto() when $default != null:
return $default(_that.text,_that.startCfi,_that.endCfi,_that.readings);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudSentenceDto extends ReadAloudSentenceDto {
  const _ReadAloudSentenceDto({required this.text, required this.startCfi, required this.endCfi, required  List<ReadAloudReadingDto> readings}): _readings = readings,super._();
  factory _ReadAloudSentenceDto.fromJson(Map<String, dynamic> json) => _$ReadAloudSentenceDtoFromJson(json);

@override final  String text;
@override final  String startCfi;
@override final  String endCfi;
 final  List<ReadAloudReadingDto> _readings;
@override List<ReadAloudReadingDto> get readings {
  if (_readings is EqualUnmodifiableListView) return _readings;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_readings);
}


/// Create a copy of ReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudSentenceDtoCopyWith<_ReadAloudSentenceDto> get copyWith => __$ReadAloudSentenceDtoCopyWithImpl<_ReadAloudSentenceDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudSentenceDto&&(identical(other.text, text) || other.text == text)&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&const DeepCollectionEquality().equals(other.readings, _readings));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,text,startCfi,endCfi,const DeepCollectionEquality().hash(_readings));
}

@override
String toString() {
    return 'ReadAloudSentenceDto(text: $text, startCfi: $startCfi, endCfi: $endCfi, readings: $readings)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudSentenceDtoCopyWith<$Res> implements $ReadAloudSentenceDtoCopyWith<$Res> {
  factory _$ReadAloudSentenceDtoCopyWith(_ReadAloudSentenceDto value, $Res Function(_ReadAloudSentenceDto) _then) = __$ReadAloudSentenceDtoCopyWithImpl;
@override @useResult
$Res call({
 String text, String startCfi, String endCfi, List<ReadAloudReadingDto> readings
});




}
/// @nodoc
class __$ReadAloudSentenceDtoCopyWithImpl<$Res>
    implements _$ReadAloudSentenceDtoCopyWith<$Res> {
  __$ReadAloudSentenceDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudSentenceDto _self;
  final $Res Function(_ReadAloudSentenceDto) _then;

/// Create a copy of ReadAloudSentenceDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? text = null,Object? startCfi = null,Object? endCfi = null,Object? readings = null,}) {
  return _then(_ReadAloudSentenceDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,readings: null == readings ? _self._readings : readings // ignore: cast_nullable_to_non_nullable
as List<ReadAloudReadingDto>,
  ));
}


}

// dart format on
