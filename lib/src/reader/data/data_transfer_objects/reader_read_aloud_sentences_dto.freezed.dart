// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_sentences_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderReadAloudSentencesDto {

 String get requestId; List<ReaderReadAloudSentenceDto> get sentences; int get readFromOffset; bool get isSectionStart; bool get isSectionEnd;
/// Create a copy of ReaderReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudSentencesDtoCopyWith<ReaderReadAloudSentencesDto> get copyWith => _$ReaderReadAloudSentencesDtoCopyWithImpl<ReaderReadAloudSentencesDto>(this as ReaderReadAloudSentencesDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudSentencesDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudSentencesDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&const DeepCollectionEquality().equals(other.sentences, _this.sentences)&&(identical(other.readFromOffset, _this.readFromOffset) || other.readFromOffset == _this.readFromOffset)&&(identical(other.isSectionStart, _this.isSectionStart) || other.isSectionStart == _this.isSectionStart)&&(identical(other.isSectionEnd, _this.isSectionEnd) || other.isSectionEnd == _this.isSectionEnd));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudSentencesDto;
  return Object.hash(runtimeType,_this.requestId,const DeepCollectionEquality().hash(_this.sentences),_this.readFromOffset,_this.isSectionStart,_this.isSectionEnd);
}

@override
String toString() {
  final _this = this as ReaderReadAloudSentencesDto;
  return 'ReaderReadAloudSentencesDto(requestId: ${_this.requestId}, sentences: ${_this.sentences}, readFromOffset: ${_this.readFromOffset}, isSectionStart: ${_this.isSectionStart}, isSectionEnd: ${_this.isSectionEnd})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudSentencesDtoCopyWith<$Res>  {
  factory $ReaderReadAloudSentencesDtoCopyWith(ReaderReadAloudSentencesDto value, $Res Function(ReaderReadAloudSentencesDto) _then) = _$ReaderReadAloudSentencesDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, List<ReaderReadAloudSentenceDto> sentences, int readFromOffset, bool isSectionStart, bool isSectionEnd
});




}
/// @nodoc
class _$ReaderReadAloudSentencesDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudSentencesDtoCopyWith<$Res> {
  _$ReaderReadAloudSentencesDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudSentencesDto _self;
  final $Res Function(ReaderReadAloudSentencesDto) _then;

/// Create a copy of ReaderReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sentences = null,Object? readFromOffset = null,Object? isSectionStart = null,Object? isSectionEnd = null,}) {
  return _then(ReaderReadAloudSentencesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sentences: null == sentences ? _self.sentences : sentences // ignore: cast_nullable_to_non_nullable
as List<ReaderReadAloudSentenceDto>,readFromOffset: null == readFromOffset ? _self.readFromOffset : readFromOffset // ignore: cast_nullable_to_non_nullable
as int,isSectionStart: null == isSectionStart ? _self.isSectionStart : isSectionStart // ignore: cast_nullable_to_non_nullable
as bool,isSectionEnd: null == isSectionEnd ? _self.isSectionEnd : isSectionEnd // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudSentencesDto].
extension ReaderReadAloudSentencesDtoPatterns on ReaderReadAloudSentencesDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudSentencesDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentencesDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudSentencesDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentencesDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudSentencesDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentencesDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  List<ReaderReadAloudSentenceDto> sentences,  int readFromOffset,  bool isSectionStart,  bool isSectionEnd)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentencesDto() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  List<ReaderReadAloudSentenceDto> sentences,  int readFromOffset,  bool isSectionStart,  bool isSectionEnd)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentencesDto():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  List<ReaderReadAloudSentenceDto> sentences,  int readFromOffset,  bool isSectionStart,  bool isSectionEnd)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentencesDto() when $default != null:
return $default(_that.requestId,_that.sentences,_that.readFromOffset,_that.isSectionStart,_that.isSectionEnd);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderReadAloudSentencesDto extends ReaderReadAloudSentencesDto {
  const _ReaderReadAloudSentencesDto({required this.requestId, required  List<ReaderReadAloudSentenceDto> sentences, required this.readFromOffset, required this.isSectionStart, required this.isSectionEnd}): _sentences = sentences,super._();
  factory _ReaderReadAloudSentencesDto.fromJson(Map<String, dynamic> json) => _$ReaderReadAloudSentencesDtoFromJson(json);

@override final  String requestId;
 final  List<ReaderReadAloudSentenceDto> _sentences;
@override List<ReaderReadAloudSentenceDto> get sentences {
  if (_sentences is EqualUnmodifiableListView) return _sentences;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_sentences);
}

@override final  int readFromOffset;
@override final  bool isSectionStart;
@override final  bool isSectionEnd;

/// Create a copy of ReaderReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudSentencesDtoCopyWith<_ReaderReadAloudSentencesDto> get copyWith => __$ReaderReadAloudSentencesDtoCopyWithImpl<_ReaderReadAloudSentencesDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudSentencesDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&const DeepCollectionEquality().equals(other.sentences, _sentences)&&(identical(other.readFromOffset, readFromOffset) || other.readFromOffset == readFromOffset)&&(identical(other.isSectionStart, isSectionStart) || other.isSectionStart == isSectionStart)&&(identical(other.isSectionEnd, isSectionEnd) || other.isSectionEnd == isSectionEnd));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,const DeepCollectionEquality().hash(_sentences),readFromOffset,isSectionStart,isSectionEnd);
}

@override
String toString() {
    return 'ReaderReadAloudSentencesDto(requestId: $requestId, sentences: $sentences, readFromOffset: $readFromOffset, isSectionStart: $isSectionStart, isSectionEnd: $isSectionEnd)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudSentencesDtoCopyWith<$Res> implements $ReaderReadAloudSentencesDtoCopyWith<$Res> {
  factory _$ReaderReadAloudSentencesDtoCopyWith(_ReaderReadAloudSentencesDto value, $Res Function(_ReaderReadAloudSentencesDto) _then) = __$ReaderReadAloudSentencesDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, List<ReaderReadAloudSentenceDto> sentences, int readFromOffset, bool isSectionStart, bool isSectionEnd
});




}
/// @nodoc
class __$ReaderReadAloudSentencesDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudSentencesDtoCopyWith<$Res> {
  __$ReaderReadAloudSentencesDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudSentencesDto _self;
  final $Res Function(_ReaderReadAloudSentencesDto) _then;

/// Create a copy of ReaderReadAloudSentencesDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sentences = null,Object? readFromOffset = null,Object? isSectionStart = null,Object? isSectionEnd = null,}) {
  return _then(_ReaderReadAloudSentencesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sentences: null == sentences ? _self._sentences : sentences // ignore: cast_nullable_to_non_nullable
as List<ReaderReadAloudSentenceDto>,readFromOffset: null == readFromOffset ? _self.readFromOffset : readFromOffset // ignore: cast_nullable_to_non_nullable
as int,isSectionStart: null == isSectionStart ? _self.isSectionStart : isSectionStart // ignore: cast_nullable_to_non_nullable
as bool,isSectionEnd: null == isSectionEnd ? _self.isSectionEnd : isSectionEnd // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
