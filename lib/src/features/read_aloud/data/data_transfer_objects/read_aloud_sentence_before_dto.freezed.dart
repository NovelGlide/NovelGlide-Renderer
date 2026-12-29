// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_sentence_before_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudSentenceBeforeDto {

 String get requestId; ReadAloudSentenceDto? get sentence; bool get isSectionStart;
/// Create a copy of ReadAloudSentenceBeforeDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudSentenceBeforeDtoCopyWith<ReadAloudSentenceBeforeDto> get copyWith => _$ReadAloudSentenceBeforeDtoCopyWithImpl<ReadAloudSentenceBeforeDto>(this as ReadAloudSentenceBeforeDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudSentenceBeforeDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudSentenceBeforeDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&(identical(other.sentence, _this.sentence) || other.sentence == _this.sentence)&&(identical(other.isSectionStart, _this.isSectionStart) || other.isSectionStart == _this.isSectionStart));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudSentenceBeforeDto;
  return Object.hash(runtimeType,_this.requestId,_this.sentence,_this.isSectionStart);
}

@override
String toString() {
  final _this = this as ReadAloudSentenceBeforeDto;
  return 'ReadAloudSentenceBeforeDto(requestId: ${_this.requestId}, sentence: ${_this.sentence}, isSectionStart: ${_this.isSectionStart})';
}


}

/// @nodoc
abstract mixin class $ReadAloudSentenceBeforeDtoCopyWith<$Res>  {
  factory $ReadAloudSentenceBeforeDtoCopyWith(ReadAloudSentenceBeforeDto value, $Res Function(ReadAloudSentenceBeforeDto) _then) = _$ReadAloudSentenceBeforeDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, ReadAloudSentenceDto? sentence, bool isSectionStart
});


$ReadAloudSentenceDtoCopyWith<$Res>? get sentence;

}
/// @nodoc
class _$ReadAloudSentenceBeforeDtoCopyWithImpl<$Res>
    implements $ReadAloudSentenceBeforeDtoCopyWith<$Res> {
  _$ReadAloudSentenceBeforeDtoCopyWithImpl(this._self, this._then);

  final ReadAloudSentenceBeforeDto _self;
  final $Res Function(ReadAloudSentenceBeforeDto) _then;

/// Create a copy of ReadAloudSentenceBeforeDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sentence = freezed,Object? isSectionStart = null,}) {
  return _then(ReadAloudSentenceBeforeDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sentence: freezed == sentence ? _self.sentence : sentence // ignore: cast_nullable_to_non_nullable
as ReadAloudSentenceDto?,isSectionStart: null == isSectionStart ? _self.isSectionStart : isSectionStart // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}
/// Create a copy of ReadAloudSentenceBeforeDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ReadAloudSentenceDtoCopyWith<$Res>? get sentence {
    if (_self.sentence == null) {
    return null;
  }

  return $ReadAloudSentenceDtoCopyWith<$Res>(_self.sentence!, (value) {
    return _then(_self.copyWith(sentence: value));
  });
}
}


/// Adds pattern-matching-related methods to [ReadAloudSentenceBeforeDto].
extension ReadAloudSentenceBeforeDtoPatterns on ReadAloudSentenceBeforeDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudSentenceBeforeDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudSentenceBeforeDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudSentenceBeforeDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentenceBeforeDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudSentenceBeforeDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentenceBeforeDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  ReadAloudSentenceDto? sentence,  bool isSectionStart)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudSentenceBeforeDto() when $default != null:
return $default(_that.requestId,_that.sentence,_that.isSectionStart);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  ReadAloudSentenceDto? sentence,  bool isSectionStart)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentenceBeforeDto():
return $default(_that.requestId,_that.sentence,_that.isSectionStart);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  ReadAloudSentenceDto? sentence,  bool isSectionStart)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentenceBeforeDto() when $default != null:
return $default(_that.requestId,_that.sentence,_that.isSectionStart);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudSentenceBeforeDto extends ReadAloudSentenceBeforeDto {
  const _ReadAloudSentenceBeforeDto({required this.requestId, required this.sentence, required this.isSectionStart}): super._();
  factory _ReadAloudSentenceBeforeDto.fromJson(Map<String, dynamic> json) => _$ReadAloudSentenceBeforeDtoFromJson(json);

@override final  String requestId;
@override final  ReadAloudSentenceDto? sentence;
@override final  bool isSectionStart;

/// Create a copy of ReadAloudSentenceBeforeDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudSentenceBeforeDtoCopyWith<_ReadAloudSentenceBeforeDto> get copyWith => __$ReadAloudSentenceBeforeDtoCopyWithImpl<_ReadAloudSentenceBeforeDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudSentenceBeforeDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&(identical(other.sentence, sentence) || other.sentence == sentence)&&(identical(other.isSectionStart, isSectionStart) || other.isSectionStart == isSectionStart));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,sentence,isSectionStart);
}

@override
String toString() {
    return 'ReadAloudSentenceBeforeDto(requestId: $requestId, sentence: $sentence, isSectionStart: $isSectionStart)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudSentenceBeforeDtoCopyWith<$Res> implements $ReadAloudSentenceBeforeDtoCopyWith<$Res> {
  factory _$ReadAloudSentenceBeforeDtoCopyWith(_ReadAloudSentenceBeforeDto value, $Res Function(_ReadAloudSentenceBeforeDto) _then) = __$ReadAloudSentenceBeforeDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, ReadAloudSentenceDto? sentence, bool isSectionStart
});


@override $ReadAloudSentenceDtoCopyWith<$Res>? get sentence;

}
/// @nodoc
class __$ReadAloudSentenceBeforeDtoCopyWithImpl<$Res>
    implements _$ReadAloudSentenceBeforeDtoCopyWith<$Res> {
  __$ReadAloudSentenceBeforeDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudSentenceBeforeDto _self;
  final $Res Function(_ReadAloudSentenceBeforeDto) _then;

/// Create a copy of ReadAloudSentenceBeforeDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sentence = freezed,Object? isSectionStart = null,}) {
  return _then(_ReadAloudSentenceBeforeDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sentence: freezed == sentence ? _self.sentence : sentence // ignore: cast_nullable_to_non_nullable
as ReadAloudSentenceDto?,isSectionStart: null == isSectionStart ? _self.isSectionStart : isSectionStart // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

/// Create a copy of ReadAloudSentenceBeforeDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ReadAloudSentenceDtoCopyWith<$Res>? get sentence {
    if (_self.sentence == null) {
    return null;
  }

  return $ReadAloudSentenceDtoCopyWith<$Res>(_self.sentence!, (value) {
    return _then(_self.copyWith(sentence: value));
  });
}
}

// dart format on
