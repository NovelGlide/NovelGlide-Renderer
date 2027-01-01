// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'screen_reader_pages_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ScreenReaderPagesDto {

 List<ScreenReaderPageDto> get pages;
/// Create a copy of ScreenReaderPagesDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ScreenReaderPagesDtoCopyWith<ScreenReaderPagesDto> get copyWith => _$ScreenReaderPagesDtoCopyWithImpl<ScreenReaderPagesDto>(this as ScreenReaderPagesDto, _$identity);

  /// Serializes this ScreenReaderPagesDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ScreenReaderPagesDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ScreenReaderPagesDto&&const DeepCollectionEquality().equals(other.pages, _this.pages));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ScreenReaderPagesDto;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.pages));
}

@override
String toString() {
  final _this = this as ScreenReaderPagesDto;
  return 'ScreenReaderPagesDto(pages: ${_this.pages})';
}


}

/// @nodoc
abstract mixin class $ScreenReaderPagesDtoCopyWith<$Res>  {
  factory $ScreenReaderPagesDtoCopyWith(ScreenReaderPagesDto value, $Res Function(ScreenReaderPagesDto) _then) = _$ScreenReaderPagesDtoCopyWithImpl;
@useResult
$Res call({
 List<ScreenReaderPageDto> pages
});




}
/// @nodoc
class _$ScreenReaderPagesDtoCopyWithImpl<$Res>
    implements $ScreenReaderPagesDtoCopyWith<$Res> {
  _$ScreenReaderPagesDtoCopyWithImpl(this._self, this._then);

  final ScreenReaderPagesDto _self;
  final $Res Function(ScreenReaderPagesDto) _then;

/// Create a copy of ScreenReaderPagesDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? pages = null,}) {
  return _then(ScreenReaderPagesDto(
pages: null == pages ? _self.pages : pages // ignore: cast_nullable_to_non_nullable
as List<ScreenReaderPageDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [ScreenReaderPagesDto].
extension ScreenReaderPagesDtoPatterns on ScreenReaderPagesDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ScreenReaderPagesDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ScreenReaderPagesDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ScreenReaderPagesDto value)  $default,){
final _that = this;
switch (_that) {
case _ScreenReaderPagesDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ScreenReaderPagesDto value)?  $default,){
final _that = this;
switch (_that) {
case _ScreenReaderPagesDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<ScreenReaderPageDto> pages)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ScreenReaderPagesDto() when $default != null:
return $default(_that.pages);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<ScreenReaderPageDto> pages)  $default,) {final _that = this;
switch (_that) {
case _ScreenReaderPagesDto():
return $default(_that.pages);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<ScreenReaderPageDto> pages)?  $default,) {final _that = this;
switch (_that) {
case _ScreenReaderPagesDto() when $default != null:
return $default(_that.pages);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ScreenReaderPagesDto extends ScreenReaderPagesDto {
  const _ScreenReaderPagesDto({required  List<ScreenReaderPageDto> pages}): _pages = pages,super._();
  factory _ScreenReaderPagesDto.fromJson(Map<String, dynamic> json) => _$ScreenReaderPagesDtoFromJson(json);

 final  List<ScreenReaderPageDto> _pages;
@override List<ScreenReaderPageDto> get pages {
  if (_pages is EqualUnmodifiableListView) return _pages;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_pages);
}


/// Create a copy of ScreenReaderPagesDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ScreenReaderPagesDtoCopyWith<_ScreenReaderPagesDto> get copyWith => __$ScreenReaderPagesDtoCopyWithImpl<_ScreenReaderPagesDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ScreenReaderPagesDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ScreenReaderPagesDto&&const DeepCollectionEquality().equals(other.pages, _pages));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_pages));
}

@override
String toString() {
    return 'ScreenReaderPagesDto(pages: $pages)';
}


}

/// @nodoc
abstract mixin class _$ScreenReaderPagesDtoCopyWith<$Res> implements $ScreenReaderPagesDtoCopyWith<$Res> {
  factory _$ScreenReaderPagesDtoCopyWith(_ScreenReaderPagesDto value, $Res Function(_ScreenReaderPagesDto) _then) = __$ScreenReaderPagesDtoCopyWithImpl;
@override @useResult
$Res call({
 List<ScreenReaderPageDto> pages
});




}
/// @nodoc
class __$ScreenReaderPagesDtoCopyWithImpl<$Res>
    implements _$ScreenReaderPagesDtoCopyWith<$Res> {
  __$ScreenReaderPagesDtoCopyWithImpl(this._self, this._then);

  final _ScreenReaderPagesDto _self;
  final $Res Function(_ScreenReaderPagesDto) _then;

/// Create a copy of ScreenReaderPagesDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? pages = null,}) {
  return _then(_ScreenReaderPagesDto(
pages: null == pages ? _self._pages : pages // ignore: cast_nullable_to_non_nullable
as List<ScreenReaderPageDto>,
  ));
}


}

// dart format on
