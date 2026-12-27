// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_offset_in_range_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderReadAloudOffsetInRangeDto {

 String get requestId; int get offset;
/// Create a copy of ReaderReadAloudOffsetInRangeDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudOffsetInRangeDtoCopyWith<ReaderReadAloudOffsetInRangeDto> get copyWith => _$ReaderReadAloudOffsetInRangeDtoCopyWithImpl<ReaderReadAloudOffsetInRangeDto>(this as ReaderReadAloudOffsetInRangeDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudOffsetInRangeDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudOffsetInRangeDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&(identical(other.offset, _this.offset) || other.offset == _this.offset));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudOffsetInRangeDto;
  return Object.hash(runtimeType,_this.requestId,_this.offset);
}

@override
String toString() {
  final _this = this as ReaderReadAloudOffsetInRangeDto;
  return 'ReaderReadAloudOffsetInRangeDto(requestId: ${_this.requestId}, offset: ${_this.offset})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudOffsetInRangeDtoCopyWith<$Res>  {
  factory $ReaderReadAloudOffsetInRangeDtoCopyWith(ReaderReadAloudOffsetInRangeDto value, $Res Function(ReaderReadAloudOffsetInRangeDto) _then) = _$ReaderReadAloudOffsetInRangeDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, int offset
});




}
/// @nodoc
class _$ReaderReadAloudOffsetInRangeDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudOffsetInRangeDtoCopyWith<$Res> {
  _$ReaderReadAloudOffsetInRangeDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudOffsetInRangeDto _self;
  final $Res Function(ReaderReadAloudOffsetInRangeDto) _then;

/// Create a copy of ReaderReadAloudOffsetInRangeDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? offset = null,}) {
  return _then(ReaderReadAloudOffsetInRangeDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,offset: null == offset ? _self.offset : offset // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudOffsetInRangeDto].
extension ReaderReadAloudOffsetInRangeDtoPatterns on ReaderReadAloudOffsetInRangeDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudOffsetInRangeDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudOffsetInRangeDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudOffsetInRangeDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  int offset)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeDto() when $default != null:
return $default(_that.requestId,_that.offset);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  int offset)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeDto():
return $default(_that.requestId,_that.offset);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  int offset)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeDto() when $default != null:
return $default(_that.requestId,_that.offset);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderReadAloudOffsetInRangeDto implements ReaderReadAloudOffsetInRangeDto {
  const _ReaderReadAloudOffsetInRangeDto({required this.requestId, required this.offset});
  factory _ReaderReadAloudOffsetInRangeDto.fromJson(Map<String, dynamic> json) => _$ReaderReadAloudOffsetInRangeDtoFromJson(json);

@override final  String requestId;
@override final  int offset;

/// Create a copy of ReaderReadAloudOffsetInRangeDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudOffsetInRangeDtoCopyWith<_ReaderReadAloudOffsetInRangeDto> get copyWith => __$ReaderReadAloudOffsetInRangeDtoCopyWithImpl<_ReaderReadAloudOffsetInRangeDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudOffsetInRangeDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&(identical(other.offset, offset) || other.offset == offset));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,offset);
}

@override
String toString() {
    return 'ReaderReadAloudOffsetInRangeDto(requestId: $requestId, offset: $offset)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudOffsetInRangeDtoCopyWith<$Res> implements $ReaderReadAloudOffsetInRangeDtoCopyWith<$Res> {
  factory _$ReaderReadAloudOffsetInRangeDtoCopyWith(_ReaderReadAloudOffsetInRangeDto value, $Res Function(_ReaderReadAloudOffsetInRangeDto) _then) = __$ReaderReadAloudOffsetInRangeDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, int offset
});




}
/// @nodoc
class __$ReaderReadAloudOffsetInRangeDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudOffsetInRangeDtoCopyWith<$Res> {
  __$ReaderReadAloudOffsetInRangeDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudOffsetInRangeDto _self;
  final $Res Function(_ReaderReadAloudOffsetInRangeDto) _then;

/// Create a copy of ReaderReadAloudOffsetInRangeDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? offset = null,}) {
  return _then(_ReaderReadAloudOffsetInRangeDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,offset: null == offset ? _self.offset : offset // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
