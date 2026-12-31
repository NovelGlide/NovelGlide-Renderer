// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_chapter_load_failure_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderChapterLoadFailureDto {

/// Null when the message names no cause this app knows — a renderer
/// built against a different cause set.
@ReaderChapterLoadFailureCauseConverter() ReaderChapterLoadFailureCauseEnum? get cause;
/// Create a copy of ReaderChapterLoadFailureDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderChapterLoadFailureDtoCopyWith<ReaderChapterLoadFailureDto> get copyWith => _$ReaderChapterLoadFailureDtoCopyWithImpl<ReaderChapterLoadFailureDto>(this as ReaderChapterLoadFailureDto, _$identity);

  /// Serializes this ReaderChapterLoadFailureDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderChapterLoadFailureDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderChapterLoadFailureDto&&(identical(other.cause, _this.cause) || other.cause == _this.cause));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderChapterLoadFailureDto;
  return Object.hash(runtimeType,_this.cause);
}

@override
String toString() {
  final _this = this as ReaderChapterLoadFailureDto;
  return 'ReaderChapterLoadFailureDto(cause: ${_this.cause})';
}


}

/// @nodoc
abstract mixin class $ReaderChapterLoadFailureDtoCopyWith<$Res>  {
  factory $ReaderChapterLoadFailureDtoCopyWith(ReaderChapterLoadFailureDto value, $Res Function(ReaderChapterLoadFailureDto) _then) = _$ReaderChapterLoadFailureDtoCopyWithImpl;
@useResult
$Res call({
@ReaderChapterLoadFailureCauseConverter() ReaderChapterLoadFailureCauseEnum? cause
});




}
/// @nodoc
class _$ReaderChapterLoadFailureDtoCopyWithImpl<$Res>
    implements $ReaderChapterLoadFailureDtoCopyWith<$Res> {
  _$ReaderChapterLoadFailureDtoCopyWithImpl(this._self, this._then);

  final ReaderChapterLoadFailureDto _self;
  final $Res Function(ReaderChapterLoadFailureDto) _then;

/// Create a copy of ReaderChapterLoadFailureDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? cause = freezed,}) {
  return _then(ReaderChapterLoadFailureDto(
cause: freezed == cause ? _self.cause : cause // ignore: cast_nullable_to_non_nullable
as ReaderChapterLoadFailureCauseEnum?,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderChapterLoadFailureDto].
extension ReaderChapterLoadFailureDtoPatterns on ReaderChapterLoadFailureDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderChapterLoadFailureDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderChapterLoadFailureDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderChapterLoadFailureDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderChapterLoadFailureDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderChapterLoadFailureDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderChapterLoadFailureDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@ReaderChapterLoadFailureCauseConverter()  ReaderChapterLoadFailureCauseEnum? cause)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderChapterLoadFailureDto() when $default != null:
return $default(_that.cause);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@ReaderChapterLoadFailureCauseConverter()  ReaderChapterLoadFailureCauseEnum? cause)  $default,) {final _that = this;
switch (_that) {
case _ReaderChapterLoadFailureDto():
return $default(_that.cause);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@ReaderChapterLoadFailureCauseConverter()  ReaderChapterLoadFailureCauseEnum? cause)?  $default,) {final _that = this;
switch (_that) {
case _ReaderChapterLoadFailureDto() when $default != null:
return $default(_that.cause);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReaderChapterLoadFailureDto implements ReaderChapterLoadFailureDto {
  const _ReaderChapterLoadFailureDto({@ReaderChapterLoadFailureCauseConverter() required this.cause});
  factory _ReaderChapterLoadFailureDto.fromJson(Map<String, dynamic> json) => _$ReaderChapterLoadFailureDtoFromJson(json);

/// Null when the message names no cause this app knows — a renderer
/// built against a different cause set.
@override@ReaderChapterLoadFailureCauseConverter() final  ReaderChapterLoadFailureCauseEnum? cause;

/// Create a copy of ReaderChapterLoadFailureDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderChapterLoadFailureDtoCopyWith<_ReaderChapterLoadFailureDto> get copyWith => __$ReaderChapterLoadFailureDtoCopyWithImpl<_ReaderChapterLoadFailureDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderChapterLoadFailureDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderChapterLoadFailureDto&&(identical(other.cause, cause) || other.cause == cause));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,cause);
}

@override
String toString() {
    return 'ReaderChapterLoadFailureDto(cause: $cause)';
}


}

/// @nodoc
abstract mixin class _$ReaderChapterLoadFailureDtoCopyWith<$Res> implements $ReaderChapterLoadFailureDtoCopyWith<$Res> {
  factory _$ReaderChapterLoadFailureDtoCopyWith(_ReaderChapterLoadFailureDto value, $Res Function(_ReaderChapterLoadFailureDto) _then) = __$ReaderChapterLoadFailureDtoCopyWithImpl;
@override @useResult
$Res call({
@ReaderChapterLoadFailureCauseConverter() ReaderChapterLoadFailureCauseEnum? cause
});




}
/// @nodoc
class __$ReaderChapterLoadFailureDtoCopyWithImpl<$Res>
    implements _$ReaderChapterLoadFailureDtoCopyWith<$Res> {
  __$ReaderChapterLoadFailureDtoCopyWithImpl(this._self, this._then);

  final _ReaderChapterLoadFailureDto _self;
  final $Res Function(_ReaderChapterLoadFailureDto) _then;

/// Create a copy of ReaderChapterLoadFailureDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? cause = freezed,}) {
  return _then(_ReaderChapterLoadFailureDto(
cause: freezed == cause ? _self.cause : cause // ignore: cast_nullable_to_non_nullable
as ReaderChapterLoadFailureCauseEnum?,
  ));
}


}

// dart format on
