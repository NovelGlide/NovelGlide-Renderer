// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_follow_cfi_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReadAloudFollowCfiRequestDto {

 String get cfi;
/// Create a copy of ReadAloudFollowCfiRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudFollowCfiRequestDtoCopyWith<ReadAloudFollowCfiRequestDto> get copyWith => _$ReadAloudFollowCfiRequestDtoCopyWithImpl<ReadAloudFollowCfiRequestDto>(this as ReadAloudFollowCfiRequestDto, _$identity);

  /// Serializes this ReadAloudFollowCfiRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReadAloudFollowCfiRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudFollowCfiRequestDto&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudFollowCfiRequestDto;
  return Object.hash(runtimeType,_this.cfi);
}

@override
String toString() {
  final _this = this as ReadAloudFollowCfiRequestDto;
  return 'ReadAloudFollowCfiRequestDto(cfi: ${_this.cfi})';
}


}

/// @nodoc
abstract mixin class $ReadAloudFollowCfiRequestDtoCopyWith<$Res>  {
  factory $ReadAloudFollowCfiRequestDtoCopyWith(ReadAloudFollowCfiRequestDto value, $Res Function(ReadAloudFollowCfiRequestDto) _then) = _$ReadAloudFollowCfiRequestDtoCopyWithImpl;
@useResult
$Res call({
 String cfi
});




}
/// @nodoc
class _$ReadAloudFollowCfiRequestDtoCopyWithImpl<$Res>
    implements $ReadAloudFollowCfiRequestDtoCopyWith<$Res> {
  _$ReadAloudFollowCfiRequestDtoCopyWithImpl(this._self, this._then);

  final ReadAloudFollowCfiRequestDto _self;
  final $Res Function(ReadAloudFollowCfiRequestDto) _then;

/// Create a copy of ReadAloudFollowCfiRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? cfi = null,}) {
  return _then(ReadAloudFollowCfiRequestDto(
cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudFollowCfiRequestDto].
extension ReadAloudFollowCfiRequestDtoPatterns on ReadAloudFollowCfiRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudFollowCfiRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudFollowCfiRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudFollowCfiRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudFollowCfiRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudFollowCfiRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudFollowCfiRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String cfi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudFollowCfiRequestDto() when $default != null:
return $default(_that.cfi);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String cfi)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudFollowCfiRequestDto():
return $default(_that.cfi);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String cfi)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudFollowCfiRequestDto() when $default != null:
return $default(_that.cfi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReadAloudFollowCfiRequestDto implements ReadAloudFollowCfiRequestDto {
  const _ReadAloudFollowCfiRequestDto({required this.cfi});
  

@override final  String cfi;

/// Create a copy of ReadAloudFollowCfiRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudFollowCfiRequestDtoCopyWith<_ReadAloudFollowCfiRequestDto> get copyWith => __$ReadAloudFollowCfiRequestDtoCopyWithImpl<_ReadAloudFollowCfiRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReadAloudFollowCfiRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudFollowCfiRequestDto&&(identical(other.cfi, cfi) || other.cfi == cfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,cfi);
}

@override
String toString() {
    return 'ReadAloudFollowCfiRequestDto(cfi: $cfi)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudFollowCfiRequestDtoCopyWith<$Res> implements $ReadAloudFollowCfiRequestDtoCopyWith<$Res> {
  factory _$ReadAloudFollowCfiRequestDtoCopyWith(_ReadAloudFollowCfiRequestDto value, $Res Function(_ReadAloudFollowCfiRequestDto) _then) = __$ReadAloudFollowCfiRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String cfi
});




}
/// @nodoc
class __$ReadAloudFollowCfiRequestDtoCopyWithImpl<$Res>
    implements _$ReadAloudFollowCfiRequestDtoCopyWith<$Res> {
  __$ReadAloudFollowCfiRequestDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudFollowCfiRequestDto _self;
  final $Res Function(_ReadAloudFollowCfiRequestDto) _then;

/// Create a copy of ReadAloudFollowCfiRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? cfi = null,}) {
  return _then(_ReadAloudFollowCfiRequestDto(
cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
