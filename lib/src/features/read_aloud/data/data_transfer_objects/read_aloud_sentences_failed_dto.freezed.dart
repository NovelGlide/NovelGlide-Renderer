// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_sentences_failed_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudSentencesFailedDto {

 String get requestId;
/// Create a copy of ReadAloudSentencesFailedDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudSentencesFailedDtoCopyWith<ReadAloudSentencesFailedDto> get copyWith => _$ReadAloudSentencesFailedDtoCopyWithImpl<ReadAloudSentencesFailedDto>(this as ReadAloudSentencesFailedDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudSentencesFailedDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudSentencesFailedDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudSentencesFailedDto;
  return Object.hash(runtimeType,_this.requestId);
}

@override
String toString() {
  final _this = this as ReadAloudSentencesFailedDto;
  return 'ReadAloudSentencesFailedDto(requestId: ${_this.requestId})';
}


}

/// @nodoc
abstract mixin class $ReadAloudSentencesFailedDtoCopyWith<$Res>  {
  factory $ReadAloudSentencesFailedDtoCopyWith(ReadAloudSentencesFailedDto value, $Res Function(ReadAloudSentencesFailedDto) _then) = _$ReadAloudSentencesFailedDtoCopyWithImpl;
@useResult
$Res call({
 String requestId
});




}
/// @nodoc
class _$ReadAloudSentencesFailedDtoCopyWithImpl<$Res>
    implements $ReadAloudSentencesFailedDtoCopyWith<$Res> {
  _$ReadAloudSentencesFailedDtoCopyWithImpl(this._self, this._then);

  final ReadAloudSentencesFailedDto _self;
  final $Res Function(ReadAloudSentencesFailedDto) _then;

/// Create a copy of ReadAloudSentencesFailedDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,}) {
  return _then(ReadAloudSentencesFailedDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudSentencesFailedDto].
extension ReadAloudSentencesFailedDtoPatterns on ReadAloudSentencesFailedDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudSentencesFailedDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudSentencesFailedDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudSentencesFailedDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentencesFailedDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudSentencesFailedDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentencesFailedDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudSentencesFailedDto() when $default != null:
return $default(_that.requestId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentencesFailedDto():
return $default(_that.requestId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentencesFailedDto() when $default != null:
return $default(_that.requestId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudSentencesFailedDto implements ReadAloudSentencesFailedDto {
  const _ReadAloudSentencesFailedDto({required this.requestId});
  factory _ReadAloudSentencesFailedDto.fromJson(Map<String, dynamic> json) => _$ReadAloudSentencesFailedDtoFromJson(json);

@override final  String requestId;

/// Create a copy of ReadAloudSentencesFailedDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudSentencesFailedDtoCopyWith<_ReadAloudSentencesFailedDto> get copyWith => __$ReadAloudSentencesFailedDtoCopyWithImpl<_ReadAloudSentencesFailedDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudSentencesFailedDto&&(identical(other.requestId, requestId) || other.requestId == requestId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId);
}

@override
String toString() {
    return 'ReadAloudSentencesFailedDto(requestId: $requestId)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudSentencesFailedDtoCopyWith<$Res> implements $ReadAloudSentencesFailedDtoCopyWith<$Res> {
  factory _$ReadAloudSentencesFailedDtoCopyWith(_ReadAloudSentencesFailedDto value, $Res Function(_ReadAloudSentencesFailedDto) _then) = __$ReadAloudSentencesFailedDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId
});




}
/// @nodoc
class __$ReadAloudSentencesFailedDtoCopyWithImpl<$Res>
    implements _$ReadAloudSentencesFailedDtoCopyWith<$Res> {
  __$ReadAloudSentencesFailedDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudSentencesFailedDto _self;
  final $Res Function(_ReadAloudSentencesFailedDto) _then;

/// Create a copy of ReadAloudSentencesFailedDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,}) {
  return _then(_ReadAloudSentencesFailedDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
