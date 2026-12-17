// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_element_ranges_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderReadAloudElementRangesRequestDto {

 String get requestId; String get sectionHref; List<String> get elementIds;
/// Create a copy of ReaderReadAloudElementRangesRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudElementRangesRequestDtoCopyWith<ReaderReadAloudElementRangesRequestDto> get copyWith => _$ReaderReadAloudElementRangesRequestDtoCopyWithImpl<ReaderReadAloudElementRangesRequestDto>(this as ReaderReadAloudElementRangesRequestDto, _$identity);

  /// Serializes this ReaderReadAloudElementRangesRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudElementRangesRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudElementRangesRequestDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&(identical(other.sectionHref, _this.sectionHref) || other.sectionHref == _this.sectionHref)&&const DeepCollectionEquality().equals(other.elementIds, _this.elementIds));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudElementRangesRequestDto;
  return Object.hash(runtimeType,_this.requestId,_this.sectionHref,const DeepCollectionEquality().hash(_this.elementIds));
}

@override
String toString() {
  final _this = this as ReaderReadAloudElementRangesRequestDto;
  return 'ReaderReadAloudElementRangesRequestDto(requestId: ${_this.requestId}, sectionHref: ${_this.sectionHref}, elementIds: ${_this.elementIds})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudElementRangesRequestDtoCopyWith<$Res>  {
  factory $ReaderReadAloudElementRangesRequestDtoCopyWith(ReaderReadAloudElementRangesRequestDto value, $Res Function(ReaderReadAloudElementRangesRequestDto) _then) = _$ReaderReadAloudElementRangesRequestDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, String sectionHref, List<String> elementIds
});




}
/// @nodoc
class _$ReaderReadAloudElementRangesRequestDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudElementRangesRequestDtoCopyWith<$Res> {
  _$ReaderReadAloudElementRangesRequestDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudElementRangesRequestDto _self;
  final $Res Function(ReaderReadAloudElementRangesRequestDto) _then;

/// Create a copy of ReaderReadAloudElementRangesRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sectionHref = null,Object? elementIds = null,}) {
  return _then(ReaderReadAloudElementRangesRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,elementIds: null == elementIds ? _self.elementIds : elementIds // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudElementRangesRequestDto].
extension ReaderReadAloudElementRangesRequestDtoPatterns on ReaderReadAloudElementRangesRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudElementRangesRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudElementRangesRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudElementRangesRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  List<String> elementIds)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.elementIds);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  List<String> elementIds)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesRequestDto():
return $default(_that.requestId,_that.sectionHref,_that.elementIds);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  String sectionHref,  List<String> elementIds)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudElementRangesRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.elementIds);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderReadAloudElementRangesRequestDto implements ReaderReadAloudElementRangesRequestDto {
  const _ReaderReadAloudElementRangesRequestDto({required this.requestId, required this.sectionHref, required  List<String> elementIds}): _elementIds = elementIds;
  

@override final  String requestId;
@override final  String sectionHref;
 final  List<String> _elementIds;
@override List<String> get elementIds {
  if (_elementIds is EqualUnmodifiableListView) return _elementIds;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_elementIds);
}


/// Create a copy of ReaderReadAloudElementRangesRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudElementRangesRequestDtoCopyWith<_ReaderReadAloudElementRangesRequestDto> get copyWith => __$ReaderReadAloudElementRangesRequestDtoCopyWithImpl<_ReaderReadAloudElementRangesRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderReadAloudElementRangesRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudElementRangesRequestDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&(identical(other.sectionHref, sectionHref) || other.sectionHref == sectionHref)&&const DeepCollectionEquality().equals(other.elementIds, _elementIds));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,sectionHref,const DeepCollectionEquality().hash(_elementIds));
}

@override
String toString() {
    return 'ReaderReadAloudElementRangesRequestDto(requestId: $requestId, sectionHref: $sectionHref, elementIds: $elementIds)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudElementRangesRequestDtoCopyWith<$Res> implements $ReaderReadAloudElementRangesRequestDtoCopyWith<$Res> {
  factory _$ReaderReadAloudElementRangesRequestDtoCopyWith(_ReaderReadAloudElementRangesRequestDto value, $Res Function(_ReaderReadAloudElementRangesRequestDto) _then) = __$ReaderReadAloudElementRangesRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, String sectionHref, List<String> elementIds
});




}
/// @nodoc
class __$ReaderReadAloudElementRangesRequestDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudElementRangesRequestDtoCopyWith<$Res> {
  __$ReaderReadAloudElementRangesRequestDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudElementRangesRequestDto _self;
  final $Res Function(_ReaderReadAloudElementRangesRequestDto) _then;

/// Create a copy of ReaderReadAloudElementRangesRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sectionHref = null,Object? elementIds = null,}) {
  return _then(_ReaderReadAloudElementRangesRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,elementIds: null == elementIds ? _self._elementIds : elementIds // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}


}

// dart format on
