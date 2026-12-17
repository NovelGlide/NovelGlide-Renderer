// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_highlight_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderReadAloudHighlightDto {

 String get startCfi; String get endCfi;/// The id of the element of the sentence's section to highlight whole in
/// place of the sentence; left out when null, which the renderer reads as
/// no element.
@JsonKey(includeIfNull: false) String? get elementId;
/// Create a copy of ReaderReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudHighlightDtoCopyWith<ReaderReadAloudHighlightDto> get copyWith => _$ReaderReadAloudHighlightDtoCopyWithImpl<ReaderReadAloudHighlightDto>(this as ReaderReadAloudHighlightDto, _$identity);

  /// Serializes this ReaderReadAloudHighlightDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudHighlightDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudHighlightDto&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.elementId, _this.elementId) || other.elementId == _this.elementId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudHighlightDto;
  return Object.hash(runtimeType,_this.startCfi,_this.endCfi,_this.elementId);
}

@override
String toString() {
  final _this = this as ReaderReadAloudHighlightDto;
  return 'ReaderReadAloudHighlightDto(startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, elementId: ${_this.elementId})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudHighlightDtoCopyWith<$Res>  {
  factory $ReaderReadAloudHighlightDtoCopyWith(ReaderReadAloudHighlightDto value, $Res Function(ReaderReadAloudHighlightDto) _then) = _$ReaderReadAloudHighlightDtoCopyWithImpl;
@useResult
$Res call({
 String startCfi, String endCfi,@JsonKey(includeIfNull: false) String? elementId
});




}
/// @nodoc
class _$ReaderReadAloudHighlightDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudHighlightDtoCopyWith<$Res> {
  _$ReaderReadAloudHighlightDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudHighlightDto _self;
  final $Res Function(ReaderReadAloudHighlightDto) _then;

/// Create a copy of ReaderReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? startCfi = null,Object? endCfi = null,Object? elementId = freezed,}) {
  return _then(ReaderReadAloudHighlightDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,elementId: freezed == elementId ? _self.elementId : elementId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudHighlightDto].
extension ReaderReadAloudHighlightDtoPatterns on ReaderReadAloudHighlightDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudHighlightDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudHighlightDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudHighlightDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudHighlightDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudHighlightDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudHighlightDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String startCfi,  String endCfi, @JsonKey(includeIfNull: false)  String? elementId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudHighlightDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.elementId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String startCfi,  String endCfi, @JsonKey(includeIfNull: false)  String? elementId)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudHighlightDto():
return $default(_that.startCfi,_that.endCfi,_that.elementId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String startCfi,  String endCfi, @JsonKey(includeIfNull: false)  String? elementId)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudHighlightDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.elementId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderReadAloudHighlightDto implements ReaderReadAloudHighlightDto {
  const _ReaderReadAloudHighlightDto({required this.startCfi, required this.endCfi, @JsonKey(includeIfNull: false) this.elementId});
  

@override final  String startCfi;
@override final  String endCfi;
/// The id of the element of the sentence's section to highlight whole in
/// place of the sentence; left out when null, which the renderer reads as
/// no element.
@override@JsonKey(includeIfNull: false) final  String? elementId;

/// Create a copy of ReaderReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudHighlightDtoCopyWith<_ReaderReadAloudHighlightDto> get copyWith => __$ReaderReadAloudHighlightDtoCopyWithImpl<_ReaderReadAloudHighlightDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderReadAloudHighlightDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudHighlightDto&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.elementId, elementId) || other.elementId == elementId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,startCfi,endCfi,elementId);
}

@override
String toString() {
    return 'ReaderReadAloudHighlightDto(startCfi: $startCfi, endCfi: $endCfi, elementId: $elementId)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudHighlightDtoCopyWith<$Res> implements $ReaderReadAloudHighlightDtoCopyWith<$Res> {
  factory _$ReaderReadAloudHighlightDtoCopyWith(_ReaderReadAloudHighlightDto value, $Res Function(_ReaderReadAloudHighlightDto) _then) = __$ReaderReadAloudHighlightDtoCopyWithImpl;
@override @useResult
$Res call({
 String startCfi, String endCfi,@JsonKey(includeIfNull: false) String? elementId
});




}
/// @nodoc
class __$ReaderReadAloudHighlightDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudHighlightDtoCopyWith<$Res> {
  __$ReaderReadAloudHighlightDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudHighlightDto _self;
  final $Res Function(_ReaderReadAloudHighlightDto) _then;

/// Create a copy of ReaderReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? startCfi = null,Object? endCfi = null,Object? elementId = freezed,}) {
  return _then(_ReaderReadAloudHighlightDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,elementId: freezed == elementId ? _self.elementId : elementId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
