// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ruby_run_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RubyRunDto {

 String get text; String get reading;
/// Create a copy of RubyRunDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RubyRunDtoCopyWith<RubyRunDto> get copyWith => _$RubyRunDtoCopyWithImpl<RubyRunDto>(this as RubyRunDto, _$identity);

  /// Serializes this RubyRunDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RubyRunDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RubyRunDto&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.reading, _this.reading) || other.reading == _this.reading));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RubyRunDto;
  return Object.hash(runtimeType,_this.text,_this.reading);
}

@override
String toString() {
  final _this = this as RubyRunDto;
  return 'RubyRunDto(text: ${_this.text}, reading: ${_this.reading})';
}


}

/// @nodoc
abstract mixin class $RubyRunDtoCopyWith<$Res>  {
  factory $RubyRunDtoCopyWith(RubyRunDto value, $Res Function(RubyRunDto) _then) = _$RubyRunDtoCopyWithImpl;
@useResult
$Res call({
 String text, String reading
});




}
/// @nodoc
class _$RubyRunDtoCopyWithImpl<$Res>
    implements $RubyRunDtoCopyWith<$Res> {
  _$RubyRunDtoCopyWithImpl(this._self, this._then);

  final RubyRunDto _self;
  final $Res Function(RubyRunDto) _then;

/// Create a copy of RubyRunDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? text = null,Object? reading = null,}) {
  return _then(RubyRunDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [RubyRunDto].
extension RubyRunDtoPatterns on RubyRunDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RubyRunDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RubyRunDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RubyRunDto value)  $default,){
final _that = this;
switch (_that) {
case _RubyRunDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RubyRunDto value)?  $default,){
final _that = this;
switch (_that) {
case _RubyRunDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String text,  String reading)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RubyRunDto() when $default != null:
return $default(_that.text,_that.reading);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String text,  String reading)  $default,) {final _that = this;
switch (_that) {
case _RubyRunDto():
return $default(_that.text,_that.reading);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String text,  String reading)?  $default,) {final _that = this;
switch (_that) {
case _RubyRunDto() when $default != null:
return $default(_that.text,_that.reading);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RubyRunDto extends RubyRunDto {
  const _RubyRunDto({required this.text, this.reading = ''}): super._();
  factory _RubyRunDto.fromJson(Map<String, dynamic> json) => _$RubyRunDtoFromJson(json);

@override final  String text;
@override@JsonKey() final  String reading;

/// Create a copy of RubyRunDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RubyRunDtoCopyWith<_RubyRunDto> get copyWith => __$RubyRunDtoCopyWithImpl<_RubyRunDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RubyRunDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RubyRunDto&&(identical(other.text, text) || other.text == text)&&(identical(other.reading, reading) || other.reading == reading));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,text,reading);
}

@override
String toString() {
    return 'RubyRunDto(text: $text, reading: $reading)';
}


}

/// @nodoc
abstract mixin class _$RubyRunDtoCopyWith<$Res> implements $RubyRunDtoCopyWith<$Res> {
  factory _$RubyRunDtoCopyWith(_RubyRunDto value, $Res Function(_RubyRunDto) _then) = __$RubyRunDtoCopyWithImpl;
@override @useResult
$Res call({
 String text, String reading
});




}
/// @nodoc
class __$RubyRunDtoCopyWithImpl<$Res>
    implements _$RubyRunDtoCopyWith<$Res> {
  __$RubyRunDtoCopyWithImpl(this._self, this._then);

  final _RubyRunDto _self;
  final $Res Function(_RubyRunDto) _then;

/// Create a copy of RubyRunDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? text = null,Object? reading = null,}) {
  return _then(_RubyRunDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
