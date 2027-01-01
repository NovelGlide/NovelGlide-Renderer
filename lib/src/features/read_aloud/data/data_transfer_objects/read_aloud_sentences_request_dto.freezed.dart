// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_sentences_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReadAloudSentencesRequestDto {

 String get requestId; String get sectionHref;/// The position to read from; null for the section's first sentence.
/// Written out even when null: the renderer refuses a request without
/// the key.
 String? get cfi; int get count; bool get withReadings;
/// Create a copy of ReadAloudSentencesRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudSentencesRequestDtoCopyWith<ReadAloudSentencesRequestDto> get copyWith => _$ReadAloudSentencesRequestDtoCopyWithImpl<ReadAloudSentencesRequestDto>(this as ReadAloudSentencesRequestDto, _$identity);

  /// Serializes this ReadAloudSentencesRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReadAloudSentencesRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudSentencesRequestDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&(identical(other.sectionHref, _this.sectionHref) || other.sectionHref == _this.sectionHref)&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi)&&(identical(other.count, _this.count) || other.count == _this.count)&&(identical(other.withReadings, _this.withReadings) || other.withReadings == _this.withReadings));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudSentencesRequestDto;
  return Object.hash(runtimeType,_this.requestId,_this.sectionHref,_this.cfi,_this.count,_this.withReadings);
}

@override
String toString() {
  final _this = this as ReadAloudSentencesRequestDto;
  return 'ReadAloudSentencesRequestDto(requestId: ${_this.requestId}, sectionHref: ${_this.sectionHref}, cfi: ${_this.cfi}, count: ${_this.count}, withReadings: ${_this.withReadings})';
}


}

/// @nodoc
abstract mixin class $ReadAloudSentencesRequestDtoCopyWith<$Res>  {
  factory $ReadAloudSentencesRequestDtoCopyWith(ReadAloudSentencesRequestDto value, $Res Function(ReadAloudSentencesRequestDto) _then) = _$ReadAloudSentencesRequestDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, String sectionHref, String? cfi, int count, bool withReadings
});




}
/// @nodoc
class _$ReadAloudSentencesRequestDtoCopyWithImpl<$Res>
    implements $ReadAloudSentencesRequestDtoCopyWith<$Res> {
  _$ReadAloudSentencesRequestDtoCopyWithImpl(this._self, this._then);

  final ReadAloudSentencesRequestDto _self;
  final $Res Function(ReadAloudSentencesRequestDto) _then;

/// Create a copy of ReadAloudSentencesRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sectionHref = null,Object? cfi = freezed,Object? count = null,Object? withReadings = null,}) {
  return _then(ReadAloudSentencesRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,cfi: freezed == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String?,count: null == count ? _self.count : count // ignore: cast_nullable_to_non_nullable
as int,withReadings: null == withReadings ? _self.withReadings : withReadings // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudSentencesRequestDto].
extension ReadAloudSentencesRequestDtoPatterns on ReadAloudSentencesRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudSentencesRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudSentencesRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudSentencesRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentencesRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudSentencesRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSentencesRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  String? cfi,  int count,  bool withReadings)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudSentencesRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.cfi,_that.count,_that.withReadings);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  String? cfi,  int count,  bool withReadings)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentencesRequestDto():
return $default(_that.requestId,_that.sectionHref,_that.cfi,_that.count,_that.withReadings);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  String sectionHref,  String? cfi,  int count,  bool withReadings)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSentencesRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.cfi,_that.count,_that.withReadings);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReadAloudSentencesRequestDto implements ReadAloudSentencesRequestDto {
  const _ReadAloudSentencesRequestDto({required this.requestId, required this.sectionHref, required this.cfi, required this.count, required this.withReadings});
  

@override final  String requestId;
@override final  String sectionHref;
/// The position to read from; null for the section's first sentence.
/// Written out even when null: the renderer refuses a request without
/// the key.
@override final  String? cfi;
@override final  int count;
@override final  bool withReadings;

/// Create a copy of ReadAloudSentencesRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudSentencesRequestDtoCopyWith<_ReadAloudSentencesRequestDto> get copyWith => __$ReadAloudSentencesRequestDtoCopyWithImpl<_ReadAloudSentencesRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReadAloudSentencesRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudSentencesRequestDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&(identical(other.sectionHref, sectionHref) || other.sectionHref == sectionHref)&&(identical(other.cfi, cfi) || other.cfi == cfi)&&(identical(other.count, count) || other.count == count)&&(identical(other.withReadings, withReadings) || other.withReadings == withReadings));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,sectionHref,cfi,count,withReadings);
}

@override
String toString() {
    return 'ReadAloudSentencesRequestDto(requestId: $requestId, sectionHref: $sectionHref, cfi: $cfi, count: $count, withReadings: $withReadings)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudSentencesRequestDtoCopyWith<$Res> implements $ReadAloudSentencesRequestDtoCopyWith<$Res> {
  factory _$ReadAloudSentencesRequestDtoCopyWith(_ReadAloudSentencesRequestDto value, $Res Function(_ReadAloudSentencesRequestDto) _then) = __$ReadAloudSentencesRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, String sectionHref, String? cfi, int count, bool withReadings
});




}
/// @nodoc
class __$ReadAloudSentencesRequestDtoCopyWithImpl<$Res>
    implements _$ReadAloudSentencesRequestDtoCopyWith<$Res> {
  __$ReadAloudSentencesRequestDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudSentencesRequestDto _self;
  final $Res Function(_ReadAloudSentencesRequestDto) _then;

/// Create a copy of ReadAloudSentencesRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sectionHref = null,Object? cfi = freezed,Object? count = null,Object? withReadings = null,}) {
  return _then(_ReadAloudSentencesRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,cfi: freezed == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String?,count: null == count ? _self.count : count // ignore: cast_nullable_to_non_nullable
as int,withReadings: null == withReadings ? _self.withReadings : withReadings // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
