// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_reading_aid_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderReadingAidDto {

 bool get enabled;@ReaderZhReadingModeConverter() ReaderZhReadingMode get zhReadingMode;@ReaderReadingAidLanguageConverter() ReadingAidLanguage get language; bool get toneSandhi;
/// Create a copy of ReaderReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadingAidDtoCopyWith<ReaderReadingAidDto> get copyWith => _$ReaderReadingAidDtoCopyWithImpl<ReaderReadingAidDto>(this as ReaderReadingAidDto, _$identity);

  /// Serializes this ReaderReadingAidDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderReadingAidDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadingAidDto&&(identical(other.enabled, _this.enabled) || other.enabled == _this.enabled)&&(identical(other.zhReadingMode, _this.zhReadingMode) || other.zhReadingMode == _this.zhReadingMode)&&(identical(other.language, _this.language) || other.language == _this.language)&&(identical(other.toneSandhi, _this.toneSandhi) || other.toneSandhi == _this.toneSandhi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadingAidDto;
  return Object.hash(runtimeType,_this.enabled,_this.zhReadingMode,_this.language,_this.toneSandhi);
}

@override
String toString() {
  final _this = this as ReaderReadingAidDto;
  return 'ReaderReadingAidDto(enabled: ${_this.enabled}, zhReadingMode: ${_this.zhReadingMode}, language: ${_this.language}, toneSandhi: ${_this.toneSandhi})';
}


}

/// @nodoc
abstract mixin class $ReaderReadingAidDtoCopyWith<$Res>  {
  factory $ReaderReadingAidDtoCopyWith(ReaderReadingAidDto value, $Res Function(ReaderReadingAidDto) _then) = _$ReaderReadingAidDtoCopyWithImpl;
@useResult
$Res call({
 bool enabled,@ReaderZhReadingModeConverter() ReaderZhReadingMode zhReadingMode,@ReaderReadingAidLanguageConverter() ReadingAidLanguage language, bool toneSandhi
});




}
/// @nodoc
class _$ReaderReadingAidDtoCopyWithImpl<$Res>
    implements $ReaderReadingAidDtoCopyWith<$Res> {
  _$ReaderReadingAidDtoCopyWithImpl(this._self, this._then);

  final ReaderReadingAidDto _self;
  final $Res Function(ReaderReadingAidDto) _then;

/// Create a copy of ReaderReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? enabled = null,Object? zhReadingMode = null,Object? language = null,Object? toneSandhi = null,}) {
  return _then(ReaderReadingAidDto(
enabled: null == enabled ? _self.enabled : enabled // ignore: cast_nullable_to_non_nullable
as bool,zhReadingMode: null == zhReadingMode ? _self.zhReadingMode : zhReadingMode // ignore: cast_nullable_to_non_nullable
as ReaderZhReadingMode,language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as ReadingAidLanguage,toneSandhi: null == toneSandhi ? _self.toneSandhi : toneSandhi // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadingAidDto].
extension ReaderReadingAidDtoPatterns on ReaderReadingAidDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadingAidDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadingAidDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadingAidDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadingAidDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadingAidDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadingAidDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool enabled, @ReaderZhReadingModeConverter()  ReaderZhReadingMode zhReadingMode, @ReaderReadingAidLanguageConverter()  ReadingAidLanguage language,  bool toneSandhi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadingAidDto() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool enabled, @ReaderZhReadingModeConverter()  ReaderZhReadingMode zhReadingMode, @ReaderReadingAidLanguageConverter()  ReadingAidLanguage language,  bool toneSandhi)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadingAidDto():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool enabled, @ReaderZhReadingModeConverter()  ReaderZhReadingMode zhReadingMode, @ReaderReadingAidLanguageConverter()  ReadingAidLanguage language,  bool toneSandhi)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadingAidDto() when $default != null:
return $default(_that.enabled,_that.zhReadingMode,_that.language,_that.toneSandhi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderReadingAidDto implements ReaderReadingAidDto {
  const _ReaderReadingAidDto({required this.enabled, @ReaderZhReadingModeConverter() required this.zhReadingMode, @ReaderReadingAidLanguageConverter() required this.language, required this.toneSandhi});
  

@override final  bool enabled;
@override@ReaderZhReadingModeConverter() final  ReaderZhReadingMode zhReadingMode;
@override@ReaderReadingAidLanguageConverter() final  ReadingAidLanguage language;
@override final  bool toneSandhi;

/// Create a copy of ReaderReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadingAidDtoCopyWith<_ReaderReadingAidDto> get copyWith => __$ReaderReadingAidDtoCopyWithImpl<_ReaderReadingAidDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderReadingAidDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadingAidDto&&(identical(other.enabled, enabled) || other.enabled == enabled)&&(identical(other.zhReadingMode, zhReadingMode) || other.zhReadingMode == zhReadingMode)&&(identical(other.language, language) || other.language == language)&&(identical(other.toneSandhi, toneSandhi) || other.toneSandhi == toneSandhi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,enabled,zhReadingMode,language,toneSandhi);
}

@override
String toString() {
    return 'ReaderReadingAidDto(enabled: $enabled, zhReadingMode: $zhReadingMode, language: $language, toneSandhi: $toneSandhi)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadingAidDtoCopyWith<$Res> implements $ReaderReadingAidDtoCopyWith<$Res> {
  factory _$ReaderReadingAidDtoCopyWith(_ReaderReadingAidDto value, $Res Function(_ReaderReadingAidDto) _then) = __$ReaderReadingAidDtoCopyWithImpl;
@override @useResult
$Res call({
 bool enabled,@ReaderZhReadingModeConverter() ReaderZhReadingMode zhReadingMode,@ReaderReadingAidLanguageConverter() ReadingAidLanguage language, bool toneSandhi
});




}
/// @nodoc
class __$ReaderReadingAidDtoCopyWithImpl<$Res>
    implements _$ReaderReadingAidDtoCopyWith<$Res> {
  __$ReaderReadingAidDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadingAidDto _self;
  final $Res Function(_ReaderReadingAidDto) _then;

/// Create a copy of ReaderReadingAidDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? enabled = null,Object? zhReadingMode = null,Object? language = null,Object? toneSandhi = null,}) {
  return _then(_ReaderReadingAidDto(
enabled: null == enabled ? _self.enabled : enabled // ignore: cast_nullable_to_non_nullable
as bool,zhReadingMode: null == zhReadingMode ? _self.zhReadingMode : zhReadingMode // ignore: cast_nullable_to_non_nullable
as ReaderZhReadingMode,language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as ReadingAidLanguage,toneSandhi: null == toneSandhi ? _self.toneSandhi : toneSandhi // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
