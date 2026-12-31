// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_sentences_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudSentencesDto {

 String get requestId; List<ReadAloudSentenceDto> get sentences; int get readFromOffset; bool get isSectionStart; bool get isSectionEnd;
/// Create a copy of ReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudSentencesDtoCopyWith<ReadAloudSentencesDto> get copyWith => _$ReadAloudSentencesDtoCopyWithImpl<ReadAloudSentencesDto>(this as ReadAloudSentencesDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudSentencesDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudSentencesDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&const DeepCollectionEquality().equals(other.sentences, _this.sentences)&&(identical(other.readFromOffset, _this.readFromOffset) || other.readFromOffset == _this.readFromOffset)&&(identical(other.isSectionStart, _this.isSectionStart) || other.isSectionStart == _this.isSectionStart)&&(identical(other.isSectionEnd, _this.isSectionEnd) || other.isSectionEnd == _this.isSectionEnd));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudSentencesDto;
  return Object.hash(runtimeType,_this.requestId,const DeepCollectionEquality().hash(_this.sentences),_this.readFromOffset,_this.isSectionStart,_this.isSectionEnd);
}

@override
String toString() {
  final _this = this as ReadAloudSentencesDto;
  return 'ReadAloudSentencesDto(requestId: ${_this.requestId}, sentences: ${_this.sentences}, readFromOffset: ${_this.readFromOffset}, isSectionStart: ${_this.isSectionStart}, isSectionEnd: ${_this.isSectionEnd})';
}


}

/// @nodoc
abstract mixin class $ReadAloudSentencesDtoCopyWith<$Res>  {
  factory $ReadAloudSentencesDtoCopyWith(ReadAloudSentencesDto value, $Res Function(ReadAloudSentencesDto) _then) = _$ReadAloudSentencesDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, List<ReadAloudSentenceDto> sentences, int readFromOffset, bool isSectionStart, bool isSectionEnd
});




}
/// @nodoc
class _$ReadAloudSentencesDtoCopyWithImpl<$Res>
    implements $ReadAloudSentencesDtoCopyWith<$Res> {
  _$ReadAloudSentencesDtoCopyWithImpl(this._self, this._then);

  final ReadAloudSentencesDto _self;
  final $Res Function(ReadAloudSentencesDto) _then;

/// Create a copy of ReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sentences = null,Object? readFromOffset = null,Object? isSectionStart = null,Object? isSectionEnd = null,}) {
  return _then(ReadAloudSentencesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sentences: null == sentences ? _self.sentences : sentences // ignore: cast_nullable_to_non_nullable
as List<ReadAloudSentenceDto>,readFromOffset: null == readFromOffset ? _self.readFromOffset : readFromOffset // ignore: cast_nullable_to_non_nullable
as int,isSectionStart: null == isSectionStart ? _self.isSectionStart : isSectionStart // ignore: cast_nullable_to_non_nullable
as bool,isSectionEnd: null == isSectionEnd ? _self.isSectionEnd : isSectionEnd // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudSentencesDto].
extension ReadAloudSentencesDtoPatterns on ReadAloudSentencesDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudSentencesDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudSentencesDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudSentencesDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentencesDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudSentencesDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentencesDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  List<ReadAloudSentenceDto> sentences,  int readFromOffset,  bool isSectionStart,  bool isSectionEnd)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudSentencesDto() when $default != null:
return $default(_that.requestId,_that.sentences,_that.readFromOffset,_that.isSectionStart,_that.isSectionEnd);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  List<ReadAloudSentenceDto> sentences,  int readFromOffset,  bool isSectionStart,  bool isSectionEnd)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentencesDto():
return $default(_that.requestId,_that.sentences,_that.readFromOffset,_that.isSectionStart,_that.isSectionEnd);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  List<ReadAloudSentenceDto> sentences,  int readFromOffset,  bool isSectionStart,  bool isSectionEnd)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentencesDto() when $default != null:
return $default(_that.requestId,_that.sentences,_that.readFromOffset,_that.isSectionStart,_that.isSectionEnd);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudSentencesDto extends ReadAloudSentencesDto {
  const _ReadAloudSentencesDto({required this.requestId, required  List<ReadAloudSentenceDto> sentences, required this.readFromOffset, required this.isSectionStart, required this.isSectionEnd}): _sentences = sentences,super._();
  factory _ReadAloudSentencesDto.fromJson(Map<String, dynamic> json) => _$ReadAloudSentencesDtoFromJson(json);

@override final  String requestId;
 final  List<ReadAloudSentenceDto> _sentences;
@override List<ReadAloudSentenceDto> get sentences {
  if (_sentences is EqualUnmodifiableListView) return _sentences;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_sentences);
}

@override final  int readFromOffset;
@override final  bool isSectionStart;
@override final  bool isSectionEnd;

/// Create a copy of ReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudSentencesDtoCopyWith<_ReadAloudSentencesDto> get copyWith => __$ReadAloudSentencesDtoCopyWithImpl<_ReadAloudSentencesDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudSentencesDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&const DeepCollectionEquality().equals(other.sentences, _sentences)&&(identical(other.readFromOffset, readFromOffset) || other.readFromOffset == readFromOffset)&&(identical(other.isSectionStart, isSectionStart) || other.isSectionStart == isSectionStart)&&(identical(other.isSectionEnd, isSectionEnd) || other.isSectionEnd == isSectionEnd));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,const DeepCollectionEquality().hash(_sentences),readFromOffset,isSectionStart,isSectionEnd);
}

@override
String toString() {
    return 'ReadAloudSentencesDto(requestId: $requestId, sentences: $sentences, readFromOffset: $readFromOffset, isSectionStart: $isSectionStart, isSectionEnd: $isSectionEnd)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudSentencesDtoCopyWith<$Res> implements $ReadAloudSentencesDtoCopyWith<$Res> {
  factory _$ReadAloudSentencesDtoCopyWith(_ReadAloudSentencesDto value, $Res Function(_ReadAloudSentencesDto) _then) = __$ReadAloudSentencesDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, List<ReadAloudSentenceDto> sentences, int readFromOffset, bool isSectionStart, bool isSectionEnd
});




}
/// @nodoc
class __$ReadAloudSentencesDtoCopyWithImpl<$Res>
    implements _$ReadAloudSentencesDtoCopyWith<$Res> {
  __$ReadAloudSentencesDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudSentencesDto _self;
  final $Res Function(_ReadAloudSentencesDto) _then;

/// Create a copy of ReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sentences = null,Object? readFromOffset = null,Object? isSectionStart = null,Object? isSectionEnd = null,}) {
  return _then(_ReadAloudSentencesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sentences: null == sentences ? _self._sentences : sentences // ignore: cast_nullable_to_non_nullable
as List<ReadAloudSentenceDto>,readFromOffset: null == readFromOffset ? _self.readFromOffset : readFromOffset // ignore: cast_nullable_to_non_nullable
as int,isSectionStart: null == isSectionStart ? _self.isSectionStart : isSectionStart // ignore: cast_nullable_to_non_nullable
as bool,isSectionEnd: null == isSectionEnd ? _self.isSectionEnd : isSectionEnd // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
