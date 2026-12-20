// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_element_ranges_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderReadAloudElementRangesDto {

 String get requestId;/// One entry per asked id, in the order asked; null for an id the
/// section does not have or an element with nothing to read.
 List<ReaderReadAloudElementRangeDto?> get ranges;
/// Create a copy of ReaderReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudElementRangesDtoCopyWith<ReaderReadAloudElementRangesDto> get copyWith => _$ReaderReadAloudElementRangesDtoCopyWithImpl<ReaderReadAloudElementRangesDto>(this as ReaderReadAloudElementRangesDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudElementRangesDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudElementRangesDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&const DeepCollectionEquality().equals(other.ranges, _this.ranges));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudElementRangesDto;
  return Object.hash(runtimeType,_this.requestId,const DeepCollectionEquality().hash(_this.ranges));
}

@override
String toString() {
  final _this = this as ReaderReadAloudElementRangesDto;
  return 'ReaderReadAloudElementRangesDto(requestId: ${_this.requestId}, ranges: ${_this.ranges})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudElementRangesDtoCopyWith<$Res>  {
  factory $ReaderReadAloudElementRangesDtoCopyWith(ReaderReadAloudElementRangesDto value, $Res Function(ReaderReadAloudElementRangesDto) _then) = _$ReaderReadAloudElementRangesDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, List<ReaderReadAloudElementRangeDto?> ranges
});




}
/// @nodoc
class _$ReaderReadAloudElementRangesDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudElementRangesDtoCopyWith<$Res> {
  _$ReaderReadAloudElementRangesDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudElementRangesDto _self;
  final $Res Function(ReaderReadAloudElementRangesDto) _then;

/// Create a copy of ReaderReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? ranges = null,}) {
  return _then(ReaderReadAloudElementRangesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,ranges: null == ranges ? _self.ranges : ranges // ignore: cast_nullable_to_non_nullable
as List<ReaderReadAloudElementRangeDto?>,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudElementRangesDto].
extension ReaderReadAloudElementRangesDtoPatterns on ReaderReadAloudElementRangesDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudElementRangesDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudElementRangesDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudElementRangesDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  List<ReaderReadAloudElementRangeDto?> ranges)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesDto() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  List<ReaderReadAloudElementRangeDto?> ranges)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesDto():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  List<ReaderReadAloudElementRangeDto?> ranges)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesDto() when $default != null:
return $default(_that.requestId,_that.ranges);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderReadAloudElementRangesDto extends ReaderReadAloudElementRangesDto {
  const _ReaderReadAloudElementRangesDto({required this.requestId, required  List<ReaderReadAloudElementRangeDto?> ranges}): _ranges = ranges,super._();
  factory _ReaderReadAloudElementRangesDto.fromJson(Map<String, dynamic> json) => _$ReaderReadAloudElementRangesDtoFromJson(json);

@override final  String requestId;
/// One entry per asked id, in the order asked; null for an id the
/// section does not have or an element with nothing to read.
 final  List<ReaderReadAloudElementRangeDto?> _ranges;
/// One entry per asked id, in the order asked; null for an id the
/// section does not have or an element with nothing to read.
@override List<ReaderReadAloudElementRangeDto?> get ranges {
  if (_ranges is EqualUnmodifiableListView) return _ranges;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_ranges);
}


/// Create a copy of ReaderReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudElementRangesDtoCopyWith<_ReaderReadAloudElementRangesDto> get copyWith => __$ReaderReadAloudElementRangesDtoCopyWithImpl<_ReaderReadAloudElementRangesDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudElementRangesDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&const DeepCollectionEquality().equals(other.ranges, _ranges));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,const DeepCollectionEquality().hash(_ranges));
}

@override
String toString() {
    return 'ReaderReadAloudElementRangesDto(requestId: $requestId, ranges: $ranges)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudElementRangesDtoCopyWith<$Res> implements $ReaderReadAloudElementRangesDtoCopyWith<$Res> {
  factory _$ReaderReadAloudElementRangesDtoCopyWith(_ReaderReadAloudElementRangesDto value, $Res Function(_ReaderReadAloudElementRangesDto) _then) = __$ReaderReadAloudElementRangesDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, List<ReaderReadAloudElementRangeDto?> ranges
});




}
/// @nodoc
class __$ReaderReadAloudElementRangesDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudElementRangesDtoCopyWith<$Res> {
  __$ReaderReadAloudElementRangesDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudElementRangesDto _self;
  final $Res Function(_ReaderReadAloudElementRangesDto) _then;

/// Create a copy of ReaderReadAloudElementRangesDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? ranges = null,}) {
  return _then(_ReaderReadAloudElementRangesDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,ranges: null == ranges ? _self._ranges : ranges // ignore: cast_nullable_to_non_nullable
as List<ReaderReadAloudElementRangeDto?>,
  ));
}


}

// dart format on
