// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_sentence_before_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderReadAloudSentenceBeforeRequestDto {

 String get requestId; String get sectionHref;/// Null for the section's end. Written out even when null: the renderer
/// refuses a request without the key.
 String? get cfi;
/// Create a copy of ReaderReadAloudSentenceBeforeRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudSentenceBeforeRequestDtoCopyWith<ReaderReadAloudSentenceBeforeRequestDto> get copyWith => _$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl<ReaderReadAloudSentenceBeforeRequestDto>(this as ReaderReadAloudSentenceBeforeRequestDto, _$identity);

  /// Serializes this ReaderReadAloudSentenceBeforeRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudSentenceBeforeRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudSentenceBeforeRequestDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&(identical(other.sectionHref, _this.sectionHref) || other.sectionHref == _this.sectionHref)&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudSentenceBeforeRequestDto;
  return Object.hash(runtimeType,_this.requestId,_this.sectionHref,_this.cfi);
}

@override
String toString() {
  final _this = this as ReaderReadAloudSentenceBeforeRequestDto;
  return 'ReaderReadAloudSentenceBeforeRequestDto(requestId: ${_this.requestId}, sectionHref: ${_this.sectionHref}, cfi: ${_this.cfi})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudSentenceBeforeRequestDtoCopyWith<$Res>  {
  factory $ReaderReadAloudSentenceBeforeRequestDtoCopyWith(ReaderReadAloudSentenceBeforeRequestDto value, $Res Function(ReaderReadAloudSentenceBeforeRequestDto) _then) = _$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, String sectionHref, String? cfi
});




}
/// @nodoc
class _$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudSentenceBeforeRequestDtoCopyWith<$Res> {
  _$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudSentenceBeforeRequestDto _self;
  final $Res Function(ReaderReadAloudSentenceBeforeRequestDto) _then;

/// Create a copy of ReaderReadAloudSentenceBeforeRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sectionHref = null,Object? cfi = freezed,}) {
  return _then(ReaderReadAloudSentenceBeforeRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,cfi: freezed == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudSentenceBeforeRequestDto].
extension ReaderReadAloudSentenceBeforeRequestDtoPatterns on ReaderReadAloudSentenceBeforeRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudSentenceBeforeRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceBeforeRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudSentenceBeforeRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceBeforeRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudSentenceBeforeRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceBeforeRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  String? cfi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceBeforeRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.cfi);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  String sectionHref,  String? cfi)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceBeforeRequestDto():
return $default(_that.requestId,_that.sectionHref,_that.cfi);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  String sectionHref,  String? cfi)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudSentenceBeforeRequestDto() when $default != null:
return $default(_that.requestId,_that.sectionHref,_that.cfi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderReadAloudSentenceBeforeRequestDto implements ReaderReadAloudSentenceBeforeRequestDto {
  const _ReaderReadAloudSentenceBeforeRequestDto({required this.requestId, required this.sectionHref, required this.cfi});
  

@override final  String requestId;
@override final  String sectionHref;
/// Null for the section's end. Written out even when null: the renderer
/// refuses a request without the key.
@override final  String? cfi;

/// Create a copy of ReaderReadAloudSentenceBeforeRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudSentenceBeforeRequestDtoCopyWith<_ReaderReadAloudSentenceBeforeRequestDto> get copyWith => __$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl<_ReaderReadAloudSentenceBeforeRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderReadAloudSentenceBeforeRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudSentenceBeforeRequestDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&(identical(other.sectionHref, sectionHref) || other.sectionHref == sectionHref)&&(identical(other.cfi, cfi) || other.cfi == cfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,sectionHref,cfi);
}

@override
String toString() {
    return 'ReaderReadAloudSentenceBeforeRequestDto(requestId: $requestId, sectionHref: $sectionHref, cfi: $cfi)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudSentenceBeforeRequestDtoCopyWith<$Res> implements $ReaderReadAloudSentenceBeforeRequestDtoCopyWith<$Res> {
  factory _$ReaderReadAloudSentenceBeforeRequestDtoCopyWith(_ReaderReadAloudSentenceBeforeRequestDto value, $Res Function(_ReaderReadAloudSentenceBeforeRequestDto) _then) = __$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, String sectionHref, String? cfi
});




}
/// @nodoc
class __$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudSentenceBeforeRequestDtoCopyWith<$Res> {
  __$ReaderReadAloudSentenceBeforeRequestDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudSentenceBeforeRequestDto _self;
  final $Res Function(_ReaderReadAloudSentenceBeforeRequestDto) _then;

/// Create a copy of ReaderReadAloudSentenceBeforeRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sectionHref = null,Object? cfi = freezed,}) {
  return _then(_ReaderReadAloudSentenceBeforeRequestDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionHref: null == sectionHref ? _self.sectionHref : sectionHref // ignore: cast_nullable_to_non_nullable
as String,cfi: freezed == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
