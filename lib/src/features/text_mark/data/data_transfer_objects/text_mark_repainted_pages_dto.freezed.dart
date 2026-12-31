// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'text_mark_repainted_pages_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TextMarkRepaintedPagesDto {

 String get sectionCfi; List<int> get pages;
/// Create a copy of TextMarkRepaintedPagesDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TextMarkRepaintedPagesDtoCopyWith<TextMarkRepaintedPagesDto> get copyWith => _$TextMarkRepaintedPagesDtoCopyWithImpl<TextMarkRepaintedPagesDto>(this as TextMarkRepaintedPagesDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as TextMarkRepaintedPagesDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TextMarkRepaintedPagesDto&&(identical(other.sectionCfi, _this.sectionCfi) || other.sectionCfi == _this.sectionCfi)&&const DeepCollectionEquality().equals(other.pages, _this.pages));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TextMarkRepaintedPagesDto;
  return Object.hash(runtimeType,_this.sectionCfi,const DeepCollectionEquality().hash(_this.pages));
}

@override
String toString() {
  final _this = this as TextMarkRepaintedPagesDto;
  return 'TextMarkRepaintedPagesDto(sectionCfi: ${_this.sectionCfi}, pages: ${_this.pages})';
}


}

/// @nodoc
abstract mixin class $TextMarkRepaintedPagesDtoCopyWith<$Res>  {
  factory $TextMarkRepaintedPagesDtoCopyWith(TextMarkRepaintedPagesDto value, $Res Function(TextMarkRepaintedPagesDto) _then) = _$TextMarkRepaintedPagesDtoCopyWithImpl;
@useResult
$Res call({
 String sectionCfi, List<int> pages
});




}
/// @nodoc
class _$TextMarkRepaintedPagesDtoCopyWithImpl<$Res>
    implements $TextMarkRepaintedPagesDtoCopyWith<$Res> {
  _$TextMarkRepaintedPagesDtoCopyWithImpl(this._self, this._then);

  final TextMarkRepaintedPagesDto _self;
  final $Res Function(TextMarkRepaintedPagesDto) _then;

/// Create a copy of TextMarkRepaintedPagesDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? sectionCfi = null,Object? pages = null,}) {
  return _then(TextMarkRepaintedPagesDto(
sectionCfi: null == sectionCfi ? _self.sectionCfi : sectionCfi // ignore: cast_nullable_to_non_nullable
as String,pages: null == pages ? _self.pages : pages // ignore: cast_nullable_to_non_nullable
as List<int>,
  ));
}

}


/// Adds pattern-matching-related methods to [TextMarkRepaintedPagesDto].
extension TextMarkRepaintedPagesDtoPatterns on TextMarkRepaintedPagesDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TextMarkRepaintedPagesDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TextMarkRepaintedPagesDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TextMarkRepaintedPagesDto value)  $default,){
final _that = this;
switch (_that) {
case _TextMarkRepaintedPagesDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TextMarkRepaintedPagesDto value)?  $default,){
final _that = this;
switch (_that) {
case _TextMarkRepaintedPagesDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String sectionCfi,  List<int> pages)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TextMarkRepaintedPagesDto() when $default != null:
return $default(_that.sectionCfi,_that.pages);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String sectionCfi,  List<int> pages)  $default,) {final _that = this;
switch (_that) {
case _TextMarkRepaintedPagesDto():
return $default(_that.sectionCfi,_that.pages);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String sectionCfi,  List<int> pages)?  $default,) {final _that = this;
switch (_that) {
case _TextMarkRepaintedPagesDto() when $default != null:
return $default(_that.sectionCfi,_that.pages);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _TextMarkRepaintedPagesDto extends TextMarkRepaintedPagesDto {
  const _TextMarkRepaintedPagesDto({required this.sectionCfi, required  List<int> pages}): _pages = pages,super._();
  factory _TextMarkRepaintedPagesDto.fromJson(Map<String, dynamic> json) => _$TextMarkRepaintedPagesDtoFromJson(json);

@override final  String sectionCfi;
 final  List<int> _pages;
@override List<int> get pages {
  if (_pages is EqualUnmodifiableListView) return _pages;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_pages);
}


/// Create a copy of TextMarkRepaintedPagesDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TextMarkRepaintedPagesDtoCopyWith<_TextMarkRepaintedPagesDto> get copyWith => __$TextMarkRepaintedPagesDtoCopyWithImpl<_TextMarkRepaintedPagesDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TextMarkRepaintedPagesDto&&(identical(other.sectionCfi, sectionCfi) || other.sectionCfi == sectionCfi)&&const DeepCollectionEquality().equals(other.pages, _pages));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,sectionCfi,const DeepCollectionEquality().hash(_pages));
}

@override
String toString() {
    return 'TextMarkRepaintedPagesDto(sectionCfi: $sectionCfi, pages: $pages)';
}


}

/// @nodoc
abstract mixin class _$TextMarkRepaintedPagesDtoCopyWith<$Res> implements $TextMarkRepaintedPagesDtoCopyWith<$Res> {
  factory _$TextMarkRepaintedPagesDtoCopyWith(_TextMarkRepaintedPagesDto value, $Res Function(_TextMarkRepaintedPagesDto) _then) = __$TextMarkRepaintedPagesDtoCopyWithImpl;
@override @useResult
$Res call({
 String sectionCfi, List<int> pages
});




}
/// @nodoc
class __$TextMarkRepaintedPagesDtoCopyWithImpl<$Res>
    implements _$TextMarkRepaintedPagesDtoCopyWith<$Res> {
  __$TextMarkRepaintedPagesDtoCopyWithImpl(this._self, this._then);

  final _TextMarkRepaintedPagesDto _self;
  final $Res Function(_TextMarkRepaintedPagesDto) _then;

/// Create a copy of TextMarkRepaintedPagesDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? sectionCfi = null,Object? pages = null,}) {
  return _then(_TextMarkRepaintedPagesDto(
sectionCfi: null == sectionCfi ? _self.sectionCfi : sectionCfi // ignore: cast_nullable_to_non_nullable
as String,pages: null == pages ? _self._pages : pages // ignore: cast_nullable_to_non_nullable
as List<int>,
  ));
}


}

// dart format on
