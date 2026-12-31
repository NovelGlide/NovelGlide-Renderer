// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_spine_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudSpineDto {

 List<ReadAloudSpineSectionDto> get sections;
/// Create a copy of ReadAloudSpineDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudSpineDtoCopyWith<ReadAloudSpineDto> get copyWith => _$ReadAloudSpineDtoCopyWithImpl<ReadAloudSpineDto>(this as ReadAloudSpineDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudSpineDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudSpineDto&&const DeepCollectionEquality().equals(other.sections, _this.sections));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudSpineDto;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.sections));
}

@override
String toString() {
  final _this = this as ReadAloudSpineDto;
  return 'ReadAloudSpineDto(sections: ${_this.sections})';
}


}

/// @nodoc
abstract mixin class $ReadAloudSpineDtoCopyWith<$Res>  {
  factory $ReadAloudSpineDtoCopyWith(ReadAloudSpineDto value, $Res Function(ReadAloudSpineDto) _then) = _$ReadAloudSpineDtoCopyWithImpl;
@useResult
$Res call({
 List<ReadAloudSpineSectionDto> sections
});




}
/// @nodoc
class _$ReadAloudSpineDtoCopyWithImpl<$Res>
    implements $ReadAloudSpineDtoCopyWith<$Res> {
  _$ReadAloudSpineDtoCopyWithImpl(this._self, this._then);

  final ReadAloudSpineDto _self;
  final $Res Function(ReadAloudSpineDto) _then;

/// Create a copy of ReadAloudSpineDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? sections = null,}) {
  return _then(ReadAloudSpineDto(
sections: null == sections ? _self.sections : sections // ignore: cast_nullable_to_non_nullable
as List<ReadAloudSpineSectionDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudSpineDto].
extension ReadAloudSpineDtoPatterns on ReadAloudSpineDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudSpineDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudSpineDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudSpineDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSpineDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudSpineDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudSpineDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<ReadAloudSpineSectionDto> sections)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudSpineDto() when $default != null:
return $default(_that.sections);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<ReadAloudSpineSectionDto> sections)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSpineDto():
return $default(_that.sections);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<ReadAloudSpineSectionDto> sections)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudSpineDto() when $default != null:
return $default(_that.sections);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudSpineDto extends ReadAloudSpineDto {
  const _ReadAloudSpineDto({ List<ReadAloudSpineSectionDto> sections = const <ReadAloudSpineSectionDto>[]}): _sections = sections,super._();
  factory _ReadAloudSpineDto.fromJson(Map<String, dynamic> json) => _$ReadAloudSpineDtoFromJson(json);

 final  List<ReadAloudSpineSectionDto> _sections;
@override@JsonKey() List<ReadAloudSpineSectionDto> get sections {
  if (_sections is EqualUnmodifiableListView) return _sections;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_sections);
}


/// Create a copy of ReadAloudSpineDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudSpineDtoCopyWith<_ReadAloudSpineDto> get copyWith => __$ReadAloudSpineDtoCopyWithImpl<_ReadAloudSpineDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudSpineDto&&const DeepCollectionEquality().equals(other.sections, _sections));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_sections));
}

@override
String toString() {
    return 'ReadAloudSpineDto(sections: $sections)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudSpineDtoCopyWith<$Res> implements $ReadAloudSpineDtoCopyWith<$Res> {
  factory _$ReadAloudSpineDtoCopyWith(_ReadAloudSpineDto value, $Res Function(_ReadAloudSpineDto) _then) = __$ReadAloudSpineDtoCopyWithImpl;
@override @useResult
$Res call({
 List<ReadAloudSpineSectionDto> sections
});




}
/// @nodoc
class __$ReadAloudSpineDtoCopyWithImpl<$Res>
    implements _$ReadAloudSpineDtoCopyWith<$Res> {
  __$ReadAloudSpineDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudSpineDto _self;
  final $Res Function(_ReadAloudSpineDto) _then;

/// Create a copy of ReadAloudSpineDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? sections = null,}) {
  return _then(_ReadAloudSpineDto(
sections: null == sections ? _self._sections : sections // ignore: cast_nullable_to_non_nullable
as List<ReadAloudSpineSectionDto>,
  ));
}


}

// dart format on
