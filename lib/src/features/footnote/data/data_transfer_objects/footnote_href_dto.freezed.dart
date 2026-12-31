// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'footnote_href_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$FootnoteHrefDto {

 String get href;
/// Create a copy of FootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$FootnoteHrefDtoCopyWith<FootnoteHrefDto> get copyWith => _$FootnoteHrefDtoCopyWithImpl<FootnoteHrefDto>(this as FootnoteHrefDto, _$identity);

  /// Serializes this FootnoteHrefDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as FootnoteHrefDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is FootnoteHrefDto&&(identical(other.href, _this.href) || other.href == _this.href));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as FootnoteHrefDto;
  return Object.hash(runtimeType,_this.href);
}

@override
String toString() {
  final _this = this as FootnoteHrefDto;
  return 'FootnoteHrefDto(href: ${_this.href})';
}


}

/// @nodoc
abstract mixin class $FootnoteHrefDtoCopyWith<$Res>  {
  factory $FootnoteHrefDtoCopyWith(FootnoteHrefDto value, $Res Function(FootnoteHrefDto) _then) = _$FootnoteHrefDtoCopyWithImpl;
@useResult
$Res call({
 String href
});




}
/// @nodoc
class _$FootnoteHrefDtoCopyWithImpl<$Res>
    implements $FootnoteHrefDtoCopyWith<$Res> {
  _$FootnoteHrefDtoCopyWithImpl(this._self, this._then);

  final FootnoteHrefDto _self;
  final $Res Function(FootnoteHrefDto) _then;

/// Create a copy of FootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? href = null,}) {
  return _then(FootnoteHrefDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [FootnoteHrefDto].
extension FootnoteHrefDtoPatterns on FootnoteHrefDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _FootnoteHrefDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _FootnoteHrefDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _FootnoteHrefDto value)  $default,){
final _that = this;
switch (_that) {
case _FootnoteHrefDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _FootnoteHrefDto value)?  $default,){
final _that = this;
switch (_that) {
case _FootnoteHrefDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String href)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _FootnoteHrefDto() when $default != null:
return $default(_that.href);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String href)  $default,) {final _that = this;
switch (_that) {
case _FootnoteHrefDto():
return $default(_that.href);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String href)?  $default,) {final _that = this;
switch (_that) {
case _FootnoteHrefDto() when $default != null:
return $default(_that.href);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _FootnoteHrefDto implements FootnoteHrefDto {
  const _FootnoteHrefDto({required this.href});
  factory _FootnoteHrefDto.fromJson(Map<String, dynamic> json) => _$FootnoteHrefDtoFromJson(json);

@override final  String href;

/// Create a copy of FootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$FootnoteHrefDtoCopyWith<_FootnoteHrefDto> get copyWith => __$FootnoteHrefDtoCopyWithImpl<_FootnoteHrefDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$FootnoteHrefDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _FootnoteHrefDto&&(identical(other.href, href) || other.href == href));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,href);
}

@override
String toString() {
    return 'FootnoteHrefDto(href: $href)';
}


}

/// @nodoc
abstract mixin class _$FootnoteHrefDtoCopyWith<$Res> implements $FootnoteHrefDtoCopyWith<$Res> {
  factory _$FootnoteHrefDtoCopyWith(_FootnoteHrefDto value, $Res Function(_FootnoteHrefDto) _then) = __$FootnoteHrefDtoCopyWithImpl;
@override @useResult
$Res call({
 String href
});




}
/// @nodoc
class __$FootnoteHrefDtoCopyWithImpl<$Res>
    implements _$FootnoteHrefDtoCopyWith<$Res> {
  __$FootnoteHrefDtoCopyWithImpl(this._self, this._then);

  final _FootnoteHrefDto _self;
  final $Res Function(_FootnoteHrefDto) _then;

/// Create a copy of FootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? href = null,}) {
  return _then(_FootnoteHrefDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
