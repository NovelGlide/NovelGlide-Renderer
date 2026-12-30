// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_element_ranges_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudElementRangesDto {

 String get requestId;/// One entry per asked id, in the order asked; null for an id the
/// section does not have or an element with nothing to read.
 List<ReadAloudElementRangeDto?> get ranges;
/// Create a copy of ReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudElementRangesDtoCopyWith<ReadAloudElementRangesDto> get copyWith => _$ReadAloudElementRangesDtoCopyWithImpl<ReadAloudElementRangesDto>(this as ReadAloudElementRangesDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudElementRangesDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudElementRangesDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&const DeepCollectionEquality().equals(other.ranges, _this.ranges));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudElementRangesDto;
  return Object.hash(runtimeType,_this.requestId,const DeepCollectionEquality().hash(_this.ranges));
}

@override
String toString() {
  final _this = this as ReadAloudElementRangesDto;
  return 'ReadAloudElementRangesDto(requestId: ${_this.requestId}, ranges: ${_this.ranges})';
}


}

/// @nodoc
abstract mixin class $ReadAloudElementRangesDtoCopyWith<$Res>  {
  factory $ReadAloudElementRangesDtoCopyWith(ReadAloudElementRangesDto value, $Res Function(ReadAloudElementRangesDto) _then) = _$ReadAloudElementRangesDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, List<ReadAloudElementRangeDto?> ranges
});




}
/// @nodoc
class _$ReadAloudElementRangesDtoCopyWithImpl<$Res>
    implements $ReadAloudElementRangesDtoCopyWith<$Res> {
  _$ReadAloudElementRangesDtoCopyWithImpl(this._self, this._then);

  final ReadAloudElementRangesDto _self;
  final $Res Function(ReadAloudElementRangesDto) _then;

/// Create a copy of ReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? ranges = null,}) {
  return _then(ReadAloudElementRangesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,ranges: null == ranges ? _self.ranges : ranges // ignore: cast_nullable_to_non_nullable
as List<ReadAloudElementRangeDto?>,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudElementRangesDto].
extension ReadAloudElementRangesDtoPatterns on ReadAloudElementRangesDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudElementRangesDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudElementRangesDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudElementRangesDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudElementRangesDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudElementRangesDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudElementRangesDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  List<ReadAloudElementRangeDto?> ranges)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudElementRangesDto() when $default != null:
return $default(_that.requestId,_that.ranges);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  List<ReadAloudElementRangeDto?> ranges)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudElementRangesDto():
return $default(_that.requestId,_that.ranges);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  List<ReadAloudElementRangeDto?> ranges)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudElementRangesDto() when $default != null:
return $default(_that.requestId,_that.ranges);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudElementRangesDto extends ReadAloudElementRangesDto {
  const _ReadAloudElementRangesDto({required this.requestId, required  List<ReadAloudElementRangeDto?> ranges}): _ranges = ranges,super._();
  factory _ReadAloudElementRangesDto.fromJson(Map<String, dynamic> json) => _$ReadAloudElementRangesDtoFromJson(json);

@override final  String requestId;
/// One entry per asked id, in the order asked; null for an id the
/// section does not have or an element with nothing to read.
 final  List<ReadAloudElementRangeDto?> _ranges;
/// One entry per asked id, in the order asked; null for an id the
/// section does not have or an element with nothing to read.
@override List<ReadAloudElementRangeDto?> get ranges {
  if (_ranges is EqualUnmodifiableListView) return _ranges;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_ranges);
}


/// Create a copy of ReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudElementRangesDtoCopyWith<_ReadAloudElementRangesDto> get copyWith => __$ReadAloudElementRangesDtoCopyWithImpl<_ReadAloudElementRangesDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudElementRangesDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&const DeepCollectionEquality().equals(other.ranges, _ranges));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,const DeepCollectionEquality().hash(_ranges));
}

@override
String toString() {
    return 'ReadAloudElementRangesDto(requestId: $requestId, ranges: $ranges)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudElementRangesDtoCopyWith<$Res> implements $ReadAloudElementRangesDtoCopyWith<$Res> {
  factory _$ReadAloudElementRangesDtoCopyWith(_ReadAloudElementRangesDto value, $Res Function(_ReadAloudElementRangesDto) _then) = __$ReadAloudElementRangesDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, List<ReadAloudElementRangeDto?> ranges
});




}
/// @nodoc
class __$ReadAloudElementRangesDtoCopyWithImpl<$Res>
    implements _$ReadAloudElementRangesDtoCopyWith<$Res> {
  __$ReadAloudElementRangesDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudElementRangesDto _self;
  final $Res Function(_ReadAloudElementRangesDto) _then;

/// Create a copy of ReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? ranges = null,}) {
  return _then(_ReadAloudElementRangesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,ranges: null == ranges ? _self._ranges : ranges // ignore: cast_nullable_to_non_nullable
as List<ReadAloudElementRangeDto?>,
  ));
}


}

// dart format on
