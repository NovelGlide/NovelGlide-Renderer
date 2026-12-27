// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_spine_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderSpineDto {

 List<ReaderSpineSectionDto> get sections;
/// Create a copy of ReaderSpineDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderSpineDtoCopyWith<ReaderSpineDto> get copyWith => _$ReaderSpineDtoCopyWithImpl<ReaderSpineDto>(this as ReaderSpineDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderSpineDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderSpineDto&&const DeepCollectionEquality().equals(other.sections, _this.sections));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderSpineDto;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.sections));
}

@override
String toString() {
  final _this = this as ReaderSpineDto;
  return 'ReaderSpineDto(sections: ${_this.sections})';
}


}

/// @nodoc
abstract mixin class $ReaderSpineDtoCopyWith<$Res>  {
  factory $ReaderSpineDtoCopyWith(ReaderSpineDto value, $Res Function(ReaderSpineDto) _then) = _$ReaderSpineDtoCopyWithImpl;
@useResult
$Res call({
 List<ReaderSpineSectionDto> sections
});




}
/// @nodoc
class _$ReaderSpineDtoCopyWithImpl<$Res>
    implements $ReaderSpineDtoCopyWith<$Res> {
  _$ReaderSpineDtoCopyWithImpl(this._self, this._then);

  final ReaderSpineDto _self;
  final $Res Function(ReaderSpineDto) _then;

/// Create a copy of ReaderSpineDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? sections = null,}) {
  return _then(ReaderSpineDto(
sections: null == sections ? _self.sections : sections // ignore: cast_nullable_to_non_nullable
as List<ReaderSpineSectionDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderSpineDto].
extension ReaderSpineDtoPatterns on ReaderSpineDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderSpineDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderSpineDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderSpineDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderSpineDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderSpineDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderSpineDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<ReaderSpineSectionDto> sections)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderSpineDto() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<ReaderSpineSectionDto> sections)  $default,) {final _that = this;
switch (_that) {
case _ReaderSpineDto():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<ReaderSpineSectionDto> sections)?  $default,) {final _that = this;
switch (_that) {
case _ReaderSpineDto() when $default != null:
return $default(_that.sections);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderSpineDto extends ReaderSpineDto {
  const _ReaderSpineDto({ List<ReaderSpineSectionDto> sections = const <ReaderSpineSectionDto>[]}): _sections = sections,super._();
  factory _ReaderSpineDto.fromJson(Map<String, dynamic> json) => _$ReaderSpineDtoFromJson(json);

 final  List<ReaderSpineSectionDto> _sections;
@override@JsonKey() List<ReaderSpineSectionDto> get sections {
  if (_sections is EqualUnmodifiableListView) return _sections;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_sections);
}


/// Create a copy of ReaderSpineDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderSpineDtoCopyWith<_ReaderSpineDto> get copyWith => __$ReaderSpineDtoCopyWithImpl<_ReaderSpineDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderSpineDto&&const DeepCollectionEquality().equals(other.sections, _sections));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_sections));
}

@override
String toString() {
    return 'ReaderSpineDto(sections: $sections)';
}


}

/// @nodoc
abstract mixin class _$ReaderSpineDtoCopyWith<$Res> implements $ReaderSpineDtoCopyWith<$Res> {
  factory _$ReaderSpineDtoCopyWith(_ReaderSpineDto value, $Res Function(_ReaderSpineDto) _then) = __$ReaderSpineDtoCopyWithImpl;
@override @useResult
$Res call({
 List<ReaderSpineSectionDto> sections
});




}
/// @nodoc
class __$ReaderSpineDtoCopyWithImpl<$Res>
    implements _$ReaderSpineDtoCopyWith<$Res> {
  __$ReaderSpineDtoCopyWithImpl(this._self, this._then);

  final _ReaderSpineDto _self;
  final $Res Function(_ReaderSpineDto) _then;

/// Create a copy of ReaderSpineDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? sections = null,}) {
  return _then(_ReaderSpineDto(
sections: null == sections ? _self._sections : sections // ignore: cast_nullable_to_non_nullable
as List<ReaderSpineSectionDto>,
  ));
}


}

// dart format on
