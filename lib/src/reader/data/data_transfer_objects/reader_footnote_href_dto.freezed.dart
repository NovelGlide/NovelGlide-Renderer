// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_footnote_href_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderFootnoteHrefDto {

 String get href;
/// Create a copy of ReaderFootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderFootnoteHrefDtoCopyWith<ReaderFootnoteHrefDto> get copyWith => _$ReaderFootnoteHrefDtoCopyWithImpl<ReaderFootnoteHrefDto>(this as ReaderFootnoteHrefDto, _$identity);

  /// Serializes this ReaderFootnoteHrefDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderFootnoteHrefDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderFootnoteHrefDto&&(identical(other.href, _this.href) || other.href == _this.href));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderFootnoteHrefDto;
  return Object.hash(runtimeType,_this.href);
}

@override
String toString() {
  final _this = this as ReaderFootnoteHrefDto;
  return 'ReaderFootnoteHrefDto(href: ${_this.href})';
}


}

/// @nodoc
abstract mixin class $ReaderFootnoteHrefDtoCopyWith<$Res>  {
  factory $ReaderFootnoteHrefDtoCopyWith(ReaderFootnoteHrefDto value, $Res Function(ReaderFootnoteHrefDto) _then) = _$ReaderFootnoteHrefDtoCopyWithImpl;
@useResult
$Res call({
 String href
});




}
/// @nodoc
class _$ReaderFootnoteHrefDtoCopyWithImpl<$Res>
    implements $ReaderFootnoteHrefDtoCopyWith<$Res> {
  _$ReaderFootnoteHrefDtoCopyWithImpl(this._self, this._then);

  final ReaderFootnoteHrefDto _self;
  final $Res Function(ReaderFootnoteHrefDto) _then;

/// Create a copy of ReaderFootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? href = null,}) {
  return _then(ReaderFootnoteHrefDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderFootnoteHrefDto].
extension ReaderFootnoteHrefDtoPatterns on ReaderFootnoteHrefDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderFootnoteHrefDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderFootnoteHrefDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderFootnoteHrefDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderFootnoteHrefDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderFootnoteHrefDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderFootnoteHrefDto() when $default != null:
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
case _ReaderFootnoteHrefDto() when $default != null:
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
case _ReaderFootnoteHrefDto():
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
case _ReaderFootnoteHrefDto() when $default != null:
return $default(_that.href);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReaderFootnoteHrefDto implements ReaderFootnoteHrefDto {
  const _ReaderFootnoteHrefDto({required this.href});
  factory _ReaderFootnoteHrefDto.fromJson(Map<String, dynamic> json) => _$ReaderFootnoteHrefDtoFromJson(json);

@override final  String href;

/// Create a copy of ReaderFootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderFootnoteHrefDtoCopyWith<_ReaderFootnoteHrefDto> get copyWith => __$ReaderFootnoteHrefDtoCopyWithImpl<_ReaderFootnoteHrefDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderFootnoteHrefDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderFootnoteHrefDto&&(identical(other.href, href) || other.href == href));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,href);
}

@override
String toString() {
    return 'ReaderFootnoteHrefDto(href: $href)';
}


}

/// @nodoc
abstract mixin class _$ReaderFootnoteHrefDtoCopyWith<$Res> implements $ReaderFootnoteHrefDtoCopyWith<$Res> {
  factory _$ReaderFootnoteHrefDtoCopyWith(_ReaderFootnoteHrefDto value, $Res Function(_ReaderFootnoteHrefDto) _then) = __$ReaderFootnoteHrefDtoCopyWithImpl;
@override @useResult
$Res call({
 String href
});




}
/// @nodoc
class __$ReaderFootnoteHrefDtoCopyWithImpl<$Res>
    implements _$ReaderFootnoteHrefDtoCopyWith<$Res> {
  __$ReaderFootnoteHrefDtoCopyWithImpl(this._self, this._then);

  final _ReaderFootnoteHrefDto _self;
  final $Res Function(_ReaderFootnoteHrefDto) _then;

/// Create a copy of ReaderFootnoteHrefDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? href = null,}) {
  return _then(_ReaderFootnoteHrefDto(
href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
