// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_element_range_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderReadAloudElementRangeDto {

 String get elementId; String get startCfi; String get endCfi; int get length;
/// Create a copy of ReaderReadAloudElementRangeDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudElementRangeDtoCopyWith<ReaderReadAloudElementRangeDto> get copyWith => _$ReaderReadAloudElementRangeDtoCopyWithImpl<ReaderReadAloudElementRangeDto>(this as ReaderReadAloudElementRangeDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudElementRangeDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudElementRangeDto&&(identical(other.elementId, _this.elementId) || other.elementId == _this.elementId)&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.length, _this.length) || other.length == _this.length));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudElementRangeDto;
  return Object.hash(runtimeType,_this.elementId,_this.startCfi,_this.endCfi,_this.length);
}

@override
String toString() {
  final _this = this as ReaderReadAloudElementRangeDto;
  return 'ReaderReadAloudElementRangeDto(elementId: ${_this.elementId}, startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, length: ${_this.length})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudElementRangeDtoCopyWith<$Res>  {
  factory $ReaderReadAloudElementRangeDtoCopyWith(ReaderReadAloudElementRangeDto value, $Res Function(ReaderReadAloudElementRangeDto) _then) = _$ReaderReadAloudElementRangeDtoCopyWithImpl;
@useResult
$Res call({
 String elementId, String startCfi, String endCfi, int length
});




}
/// @nodoc
class _$ReaderReadAloudElementRangeDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudElementRangeDtoCopyWith<$Res> {
  _$ReaderReadAloudElementRangeDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudElementRangeDto _self;
  final $Res Function(ReaderReadAloudElementRangeDto) _then;

/// Create a copy of ReaderReadAloudElementRangeDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? elementId = null,Object? startCfi = null,Object? endCfi = null,Object? length = null,}) {
  return _then(ReaderReadAloudElementRangeDto(
elementId: null == elementId ? _self.elementId : elementId // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,length: null == length ? _self.length : length // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudElementRangeDto].
extension ReaderReadAloudElementRangeDtoPatterns on ReaderReadAloudElementRangeDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudElementRangeDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangeDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudElementRangeDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangeDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudElementRangeDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangeDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String elementId,  String startCfi,  String endCfi,  int length)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangeDto() when $default != null:
return $default(_that.elementId,_that.startCfi,_that.endCfi,_that.length);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String elementId,  String startCfi,  String endCfi,  int length)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangeDto():
return $default(_that.elementId,_that.startCfi,_that.endCfi,_that.length);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String elementId,  String startCfi,  String endCfi,  int length)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangeDto() when $default != null:
return $default(_that.elementId,_that.startCfi,_that.endCfi,_that.length);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderReadAloudElementRangeDto extends ReaderReadAloudElementRangeDto {
  const _ReaderReadAloudElementRangeDto({required this.elementId, required this.startCfi, required this.endCfi, required this.length}): super._();
  factory _ReaderReadAloudElementRangeDto.fromJson(Map<String, dynamic> json) => _$ReaderReadAloudElementRangeDtoFromJson(json);

@override final  String elementId;
@override final  String startCfi;
@override final  String endCfi;
@override final  int length;

/// Create a copy of ReaderReadAloudElementRangeDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudElementRangeDtoCopyWith<_ReaderReadAloudElementRangeDto> get copyWith => __$ReaderReadAloudElementRangeDtoCopyWithImpl<_ReaderReadAloudElementRangeDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudElementRangeDto&&(identical(other.elementId, elementId) || other.elementId == elementId)&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.length, length) || other.length == length));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,elementId,startCfi,endCfi,length);
}

@override
String toString() {
    return 'ReaderReadAloudElementRangeDto(elementId: $elementId, startCfi: $startCfi, endCfi: $endCfi, length: $length)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudElementRangeDtoCopyWith<$Res> implements $ReaderReadAloudElementRangeDtoCopyWith<$Res> {
  factory _$ReaderReadAloudElementRangeDtoCopyWith(_ReaderReadAloudElementRangeDto value, $Res Function(_ReaderReadAloudElementRangeDto) _then) = __$ReaderReadAloudElementRangeDtoCopyWithImpl;
@override @useResult
$Res call({
 String elementId, String startCfi, String endCfi, int length
});




}
/// @nodoc
class __$ReaderReadAloudElementRangeDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudElementRangeDtoCopyWith<$Res> {
  __$ReaderReadAloudElementRangeDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudElementRangeDto _self;
  final $Res Function(_ReaderReadAloudElementRangeDto) _then;

/// Create a copy of ReaderReadAloudElementRangeDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? elementId = null,Object? startCfi = null,Object? endCfi = null,Object? length = null,}) {
  return _then(_ReaderReadAloudElementRangeDto(
elementId: null == elementId ? _self.elementId : elementId // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,length: null == length ? _self.length : length // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
