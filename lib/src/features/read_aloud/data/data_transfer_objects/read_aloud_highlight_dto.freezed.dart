// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_highlight_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReadAloudHighlightDto {

 String get startCfi; String get endCfi;/// The id of the element of the sentence's section to highlight whole in
/// place of the sentence; left out when null, which the renderer reads as
/// no element.
@JsonKey(includeIfNull: false) String? get elementId;/// Where the voice starts when it reads only the rest of it; left out when
/// null, which the renderer reads as from the start.
@JsonKey(includeIfNull: false) String? get readFromCfi;
/// Create a copy of ReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudHighlightDtoCopyWith<ReadAloudHighlightDto> get copyWith => _$ReadAloudHighlightDtoCopyWithImpl<ReadAloudHighlightDto>(this as ReadAloudHighlightDto, _$identity);

  /// Serializes this ReadAloudHighlightDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReadAloudHighlightDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudHighlightDto&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.elementId, _this.elementId) || other.elementId == _this.elementId)&&(identical(other.readFromCfi, _this.readFromCfi) || other.readFromCfi == _this.readFromCfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudHighlightDto;
  return Object.hash(runtimeType,_this.startCfi,_this.endCfi,_this.elementId,_this.readFromCfi);
}

@override
String toString() {
  final _this = this as ReadAloudHighlightDto;
  return 'ReadAloudHighlightDto(startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, elementId: ${_this.elementId}, readFromCfi: ${_this.readFromCfi})';
}


}

/// @nodoc
abstract mixin class $ReadAloudHighlightDtoCopyWith<$Res>  {
  factory $ReadAloudHighlightDtoCopyWith(ReadAloudHighlightDto value, $Res Function(ReadAloudHighlightDto) _then) = _$ReadAloudHighlightDtoCopyWithImpl;
@useResult
$Res call({
 String startCfi, String endCfi,@JsonKey(includeIfNull: false) String? elementId,@JsonKey(includeIfNull: false) String? readFromCfi
});




}
/// @nodoc
class _$ReadAloudHighlightDtoCopyWithImpl<$Res>
    implements $ReadAloudHighlightDtoCopyWith<$Res> {
  _$ReadAloudHighlightDtoCopyWithImpl(this._self, this._then);

  final ReadAloudHighlightDto _self;
  final $Res Function(ReadAloudHighlightDto) _then;

/// Create a copy of ReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? startCfi = null,Object? endCfi = null,Object? elementId = freezed,Object? readFromCfi = freezed,}) {
  return _then(ReadAloudHighlightDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,elementId: freezed == elementId ? _self.elementId : elementId // ignore: cast_nullable_to_non_nullable
as String?,readFromCfi: freezed == readFromCfi ? _self.readFromCfi : readFromCfi // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudHighlightDto].
extension ReadAloudHighlightDtoPatterns on ReadAloudHighlightDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudHighlightDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudHighlightDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudHighlightDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudHighlightDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudHighlightDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudHighlightDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String startCfi,  String endCfi, @JsonKey(includeIfNull: false)  String? elementId, @JsonKey(includeIfNull: false)  String? readFromCfi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudHighlightDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.elementId,_that.readFromCfi);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String startCfi,  String endCfi, @JsonKey(includeIfNull: false)  String? elementId, @JsonKey(includeIfNull: false)  String? readFromCfi)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudHighlightDto():
return $default(_that.startCfi,_that.endCfi,_that.elementId,_that.readFromCfi);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String startCfi,  String endCfi, @JsonKey(includeIfNull: false)  String? elementId, @JsonKey(includeIfNull: false)  String? readFromCfi)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudHighlightDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.elementId,_that.readFromCfi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReadAloudHighlightDto implements ReadAloudHighlightDto {
  const _ReadAloudHighlightDto({required this.startCfi, required this.endCfi, @JsonKey(includeIfNull: false) this.elementId, @JsonKey(includeIfNull: false) this.readFromCfi});
  

@override final  String startCfi;
@override final  String endCfi;
/// The id of the element of the sentence's section to highlight whole in
/// place of the sentence; left out when null, which the renderer reads as
/// no element.
@override@JsonKey(includeIfNull: false) final  String? elementId;
/// Where the voice starts when it reads only the rest of it; left out when
/// null, which the renderer reads as from the start.
@override@JsonKey(includeIfNull: false) final  String? readFromCfi;

/// Create a copy of ReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudHighlightDtoCopyWith<_ReadAloudHighlightDto> get copyWith => __$ReadAloudHighlightDtoCopyWithImpl<_ReadAloudHighlightDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReadAloudHighlightDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudHighlightDto&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.elementId, elementId) || other.elementId == elementId)&&(identical(other.readFromCfi, readFromCfi) || other.readFromCfi == readFromCfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,startCfi,endCfi,elementId,readFromCfi);
}

@override
String toString() {
    return 'ReadAloudHighlightDto(startCfi: $startCfi, endCfi: $endCfi, elementId: $elementId, readFromCfi: $readFromCfi)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudHighlightDtoCopyWith<$Res> implements $ReadAloudHighlightDtoCopyWith<$Res> {
  factory _$ReadAloudHighlightDtoCopyWith(_ReadAloudHighlightDto value, $Res Function(_ReadAloudHighlightDto) _then) = __$ReadAloudHighlightDtoCopyWithImpl;
@override @useResult
$Res call({
 String startCfi, String endCfi,@JsonKey(includeIfNull: false) String? elementId,@JsonKey(includeIfNull: false) String? readFromCfi
});




}
/// @nodoc
class __$ReadAloudHighlightDtoCopyWithImpl<$Res>
    implements _$ReadAloudHighlightDtoCopyWith<$Res> {
  __$ReadAloudHighlightDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudHighlightDto _self;
  final $Res Function(_ReadAloudHighlightDto) _then;

/// Create a copy of ReadAloudHighlightDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? startCfi = null,Object? endCfi = null,Object? elementId = freezed,Object? readFromCfi = freezed,}) {
  return _then(_ReadAloudHighlightDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,elementId: freezed == elementId ? _self.elementId : elementId // ignore: cast_nullable_to_non_nullable
as String?,readFromCfi: freezed == readFromCfi ? _self.readFromCfi : readFromCfi // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
