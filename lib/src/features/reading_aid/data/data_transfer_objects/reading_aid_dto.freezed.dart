// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reading_aid_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReadingAidDto {

 bool get enabled;@ReadingAidZhReadingModeConverter() ReadingAidZhReadingModeEnum get zhReadingMode;@ReadingAidLanguageConverter() ReadingAidLanguageEnum get language; bool get toneSandhi;
/// Create a copy of ReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadingAidDtoCopyWith<ReadingAidDto> get copyWith => _$ReadingAidDtoCopyWithImpl<ReadingAidDto>(this as ReadingAidDto, _$identity);

  /// Serializes this ReadingAidDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReadingAidDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadingAidDto&&(identical(other.enabled, _this.enabled) || other.enabled == _this.enabled)&&(identical(other.zhReadingMode, _this.zhReadingMode) || other.zhReadingMode == _this.zhReadingMode)&&(identical(other.language, _this.language) || other.language == _this.language)&&(identical(other.toneSandhi, _this.toneSandhi) || other.toneSandhi == _this.toneSandhi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadingAidDto;
  return Object.hash(runtimeType,_this.enabled,_this.zhReadingMode,_this.language,_this.toneSandhi);
}

@override
String toString() {
  final _this = this as ReadingAidDto;
  return 'ReadingAidDto(enabled: ${_this.enabled}, zhReadingMode: ${_this.zhReadingMode}, language: ${_this.language}, toneSandhi: ${_this.toneSandhi})';
}


}

/// @nodoc
abstract mixin class $ReadingAidDtoCopyWith<$Res>  {
  factory $ReadingAidDtoCopyWith(ReadingAidDto value, $Res Function(ReadingAidDto) _then) = _$ReadingAidDtoCopyWithImpl;
@useResult
$Res call({
 bool enabled,@ReadingAidZhReadingModeConverter() ReadingAidZhReadingModeEnum zhReadingMode,@ReadingAidLanguageConverter() ReadingAidLanguageEnum language, bool toneSandhi
});




}
/// @nodoc
class _$ReadingAidDtoCopyWithImpl<$Res>
    implements $ReadingAidDtoCopyWith<$Res> {
  _$ReadingAidDtoCopyWithImpl(this._self, this._then);

  final ReadingAidDto _self;
  final $Res Function(ReadingAidDto) _then;

/// Create a copy of ReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? enabled = null,Object? zhReadingMode = null,Object? language = null,Object? toneSandhi = null,}) {
  return _then(ReadingAidDto(
enabled: null == enabled ? _self.enabled : enabled // ignore: cast_nullable_to_non_nullable
as bool,zhReadingMode: null == zhReadingMode ? _self.zhReadingMode : zhReadingMode // ignore: cast_nullable_to_non_nullable
as ReadingAidZhReadingModeEnum,language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as ReadingAidLanguageEnum,toneSandhi: null == toneSandhi ? _self.toneSandhi : toneSandhi // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadingAidDto].
extension ReadingAidDtoPatterns on ReadingAidDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadingAidDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadingAidDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadingAidDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadingAidDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadingAidDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadingAidDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool enabled, @ReadingAidZhReadingModeConverter()  ReadingAidZhReadingModeEnum zhReadingMode, @ReadingAidLanguageConverter()  ReadingAidLanguageEnum language,  bool toneSandhi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadingAidDto() when $default != null:
return $default(_that.enabled,_that.zhReadingMode,_that.language,_that.toneSandhi);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool enabled, @ReadingAidZhReadingModeConverter()  ReadingAidZhReadingModeEnum zhReadingMode, @ReadingAidLanguageConverter()  ReadingAidLanguageEnum language,  bool toneSandhi)  $default,) {final _that = this;
switch (_that) {
case _ReadingAidDto():
return $default(_that.enabled,_that.zhReadingMode,_that.language,_that.toneSandhi);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool enabled, @ReadingAidZhReadingModeConverter()  ReadingAidZhReadingModeEnum zhReadingMode, @ReadingAidLanguageConverter()  ReadingAidLanguageEnum language,  bool toneSandhi)?  $default,) {final _that = this;
switch (_that) {
case _ReadingAidDto() when $default != null:
return $default(_that.enabled,_that.zhReadingMode,_that.language,_that.toneSandhi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReadingAidDto implements ReadingAidDto {
  const _ReadingAidDto({required this.enabled, @ReadingAidZhReadingModeConverter() required this.zhReadingMode, @ReadingAidLanguageConverter() required this.language, required this.toneSandhi});
  

@override final  bool enabled;
@override@ReadingAidZhReadingModeConverter() final  ReadingAidZhReadingModeEnum zhReadingMode;
@override@ReadingAidLanguageConverter() final  ReadingAidLanguageEnum language;
@override final  bool toneSandhi;

/// Create a copy of ReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadingAidDtoCopyWith<_ReadingAidDto> get copyWith => __$ReadingAidDtoCopyWithImpl<_ReadingAidDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReadingAidDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadingAidDto&&(identical(other.enabled, enabled) || other.enabled == enabled)&&(identical(other.zhReadingMode, zhReadingMode) || other.zhReadingMode == zhReadingMode)&&(identical(other.language, language) || other.language == language)&&(identical(other.toneSandhi, toneSandhi) || other.toneSandhi == toneSandhi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,enabled,zhReadingMode,language,toneSandhi);
}

@override
String toString() {
    return 'ReadingAidDto(enabled: $enabled, zhReadingMode: $zhReadingMode, language: $language, toneSandhi: $toneSandhi)';
}


}

/// @nodoc
abstract mixin class _$ReadingAidDtoCopyWith<$Res> implements $ReadingAidDtoCopyWith<$Res> {
  factory _$ReadingAidDtoCopyWith(_ReadingAidDto value, $Res Function(_ReadingAidDto) _then) = __$ReadingAidDtoCopyWithImpl;
@override @useResult
$Res call({
 bool enabled,@ReadingAidZhReadingModeConverter() ReadingAidZhReadingModeEnum zhReadingMode,@ReadingAidLanguageConverter() ReadingAidLanguageEnum language, bool toneSandhi
});




}
/// @nodoc
class __$ReadingAidDtoCopyWithImpl<$Res>
    implements _$ReadingAidDtoCopyWith<$Res> {
  __$ReadingAidDtoCopyWithImpl(this._self, this._then);

  final _ReadingAidDto _self;
  final $Res Function(_ReadingAidDto) _then;

/// Create a copy of ReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? enabled = null,Object? zhReadingMode = null,Object? language = null,Object? toneSandhi = null,}) {
  return _then(_ReadingAidDto(
enabled: null == enabled ? _self.enabled : enabled // ignore: cast_nullable_to_non_nullable
as bool,zhReadingMode: null == zhReadingMode ? _self.zhReadingMode : zhReadingMode // ignore: cast_nullable_to_non_nullable
as ReadingAidZhReadingModeEnum,language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as ReadingAidLanguageEnum,toneSandhi: null == toneSandhi ? _self.toneSandhi : toneSandhi // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
