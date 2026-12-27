// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_offset_in_range_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderReadAloudOffsetInRangeRequestDto {

 String get requestId; String get sectionHref; String get startCfi; String get endCfi; String get cfi;
/// Create a copy of ReaderReadAloudOffsetInRangeRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudOffsetInRangeRequestDtoCopyWith<ReaderReadAloudOffsetInRangeRequestDto> get copyWith => _$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl<ReaderReadAloudOffsetInRangeRequestDto>(this as ReaderReadAloudOffsetInRangeRequestDto, _$identity);

  /// Serializes this ReaderReadAloudOffsetInRangeRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudOffsetInRangeRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudOffsetInRangeRequestDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&(identical(other.sectionHref, _this.sectionHref) || other.sectionHref == _this.sectionHref)&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudOffsetInRangeRequestDto;
  return Object.hash(runtimeType,_this.requestId,_this.sectionHref,_this.startCfi,_this.endCfi,_this.cfi);
}

@override
String toString() {
  final _this = this as ReaderReadAloudOffsetInRangeRequestDto;
  return 'ReaderReadAloudOffsetInRangeRequestDto(requestId: ${_this.requestId}, sectionHref: ${_this.sectionHref}, startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, cfi: ${_this.cfi})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudOffsetInRangeRequestDtoCopyWith<$Res>  {
  factory $ReaderReadAloudOffsetInRangeRequestDtoCopyWith(ReaderReadAloudOffsetInRangeRequestDto value, $Res Function(ReaderReadAloudOffsetInRangeRequestDto) _then) = _$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, String sectionHref, String startCfi, String endCfi, String cfi
});




}
/// @nodoc
class _$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudOffsetInRangeRequestDtoCopyWith<$Res> {
  _$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudOffsetInRangeRequestDto _self;
  final $Res Function(ReaderReadAloudOffsetInRangeRequestDto) _then;

/// Create a copy of ReaderReadAloudOffsetInRangeRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sectionHref = null,Object? startCfi = null,Object? endCfi = null,Object? cfi = null,}) {
  return _then(ReaderReadAloudOffsetInRangeRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudOffsetInRangeRequestDto].
extension ReaderReadAloudOffsetInRangeRequestDtoPatterns on ReaderReadAloudOffsetInRangeRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudOffsetInRangeRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudOffsetInRangeRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudOffsetInRangeRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  String startCfi,  String endCfi,  String cfi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.startCfi,_that.endCfi,_that.cfi);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  String startCfi,  String endCfi,  String cfi)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeRequestDto():
return $default(_that.requestId,_that.sectionHref,_that.startCfi,_that.endCfi,_that.cfi);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  String sectionHref,  String startCfi,  String endCfi,  String cfi)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudOffsetInRangeRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.startCfi,_that.endCfi,_that.cfi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderReadAloudOffsetInRangeRequestDto implements ReaderReadAloudOffsetInRangeRequestDto {
  const _ReaderReadAloudOffsetInRangeRequestDto({required this.requestId, required this.sectionHref, required this.startCfi, required this.endCfi, required this.cfi});
  

@override final  String requestId;
@override final  String sectionHref;
@override final  String startCfi;
@override final  String endCfi;
@override final  String cfi;

/// Create a copy of ReaderReadAloudOffsetInRangeRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudOffsetInRangeRequestDtoCopyWith<_ReaderReadAloudOffsetInRangeRequestDto> get copyWith => __$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl<_ReaderReadAloudOffsetInRangeRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderReadAloudOffsetInRangeRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudOffsetInRangeRequestDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&(identical(other.sectionHref, sectionHref) || other.sectionHref == sectionHref)&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.cfi, cfi) || other.cfi == cfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,sectionHref,startCfi,endCfi,cfi);
}

@override
String toString() {
    return 'ReaderReadAloudOffsetInRangeRequestDto(requestId: $requestId, sectionHref: $sectionHref, startCfi: $startCfi, endCfi: $endCfi, cfi: $cfi)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudOffsetInRangeRequestDtoCopyWith<$Res> implements $ReaderReadAloudOffsetInRangeRequestDtoCopyWith<$Res> {
  factory _$ReaderReadAloudOffsetInRangeRequestDtoCopyWith(_ReaderReadAloudOffsetInRangeRequestDto value, $Res Function(_ReaderReadAloudOffsetInRangeRequestDto) _then) = __$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, String sectionHref, String startCfi, String endCfi, String cfi
});




}
/// @nodoc
class __$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudOffsetInRangeRequestDtoCopyWith<$Res> {
  __$ReaderReadAloudOffsetInRangeRequestDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudOffsetInRangeRequestDto _self;
  final $Res Function(_ReaderReadAloudOffsetInRangeRequestDto) _then;

/// Create a copy of ReaderReadAloudOffsetInRangeRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sectionHref = null,Object? startCfi = null,Object? endCfi = null,Object? cfi = null,}) {
  return _then(_ReaderReadAloudOffsetInRangeRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
