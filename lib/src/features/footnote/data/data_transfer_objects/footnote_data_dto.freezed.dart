// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'footnote_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$FootnoteDataDto {

 List<RubyRunDto> get runs; String get href; bool get isTargetOnPage;
/// Create a copy of FootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$FootnoteDataDtoCopyWith<FootnoteDataDto> get copyWith => _$FootnoteDataDtoCopyWithImpl<FootnoteDataDto>(this as FootnoteDataDto, _$identity);

  /// Serializes this FootnoteDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as FootnoteDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is FootnoteDataDto&&const DeepCollectionEquality().equals(other.runs, _this.runs)&&(identical(other.href, _this.href) || other.href == _this.href)&&(identical(other.isTargetOnPage, _this.isTargetOnPage) || other.isTargetOnPage == _this.isTargetOnPage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as FootnoteDataDto;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.runs),_this.href,_this.isTargetOnPage);
}

@override
String toString() {
  final _this = this as FootnoteDataDto;
  return 'FootnoteDataDto(runs: ${_this.runs}, href: ${_this.href}, isTargetOnPage: ${_this.isTargetOnPage})';
}


}

/// @nodoc
abstract mixin class $FootnoteDataDtoCopyWith<$Res>  {
  factory $FootnoteDataDtoCopyWith(FootnoteDataDto value, $Res Function(FootnoteDataDto) _then) = _$FootnoteDataDtoCopyWithImpl;
@useResult
$Res call({
 List<RubyRunDto> runs, String href, bool isTargetOnPage
});




}
/// @nodoc
class _$FootnoteDataDtoCopyWithImpl<$Res>
    implements $FootnoteDataDtoCopyWith<$Res> {
  _$FootnoteDataDtoCopyWithImpl(this._self, this._then);

  final FootnoteDataDto _self;
  final $Res Function(FootnoteDataDto) _then;

/// Create a copy of FootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? runs = null,Object? href = null,Object? isTargetOnPage = null,}) {
  return _then(FootnoteDataDto(
runs: null == runs ? _self.runs : runs // ignore: cast_nullable_to_non_nullable
as List<RubyRunDto>,href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isTargetOnPage: null == isTargetOnPage ? _self.isTargetOnPage : isTargetOnPage // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [FootnoteDataDto].
extension FootnoteDataDtoPatterns on FootnoteDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _FootnoteDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _FootnoteDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _FootnoteDataDto value)  $default,){
final _that = this;
switch (_that) {
case _FootnoteDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _FootnoteDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _FootnoteDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<RubyRunDto> runs,  String href,  bool isTargetOnPage)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _FootnoteDataDto() when $default != null:
return $default(_that.runs,_that.href,_that.isTargetOnPage);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<RubyRunDto> runs,  String href,  bool isTargetOnPage)  $default,) {final _that = this;
switch (_that) {
case _FootnoteDataDto():
return $default(_that.runs,_that.href,_that.isTargetOnPage);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<RubyRunDto> runs,  String href,  bool isTargetOnPage)?  $default,) {final _that = this;
switch (_that) {
case _FootnoteDataDto() when $default != null:
return $default(_that.runs,_that.href,_that.isTargetOnPage);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _FootnoteDataDto extends FootnoteDataDto {
  const _FootnoteDataDto({required  List<RubyRunDto> runs, required this.href, required this.isTargetOnPage}): _runs = runs,super._();
  factory _FootnoteDataDto.fromJson(Map<String, dynamic> json) => _$FootnoteDataDtoFromJson(json);

 final  List<RubyRunDto> _runs;
@override List<RubyRunDto> get runs {
  if (_runs is EqualUnmodifiableListView) return _runs;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_runs);
}

@override final  String href;
@override final  bool isTargetOnPage;

/// Create a copy of FootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$FootnoteDataDtoCopyWith<_FootnoteDataDto> get copyWith => __$FootnoteDataDtoCopyWithImpl<_FootnoteDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$FootnoteDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _FootnoteDataDto&&const DeepCollectionEquality().equals(other.runs, _runs)&&(identical(other.href, href) || other.href == href)&&(identical(other.isTargetOnPage, isTargetOnPage) || other.isTargetOnPage == isTargetOnPage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_runs),href,isTargetOnPage);
}

@override
String toString() {
    return 'FootnoteDataDto(runs: $runs, href: $href, isTargetOnPage: $isTargetOnPage)';
}


}

/// @nodoc
abstract mixin class _$FootnoteDataDtoCopyWith<$Res> implements $FootnoteDataDtoCopyWith<$Res> {
  factory _$FootnoteDataDtoCopyWith(_FootnoteDataDto value, $Res Function(_FootnoteDataDto) _then) = __$FootnoteDataDtoCopyWithImpl;
@override @useResult
$Res call({
 List<RubyRunDto> runs, String href, bool isTargetOnPage
});




}
/// @nodoc
class __$FootnoteDataDtoCopyWithImpl<$Res>
    implements _$FootnoteDataDtoCopyWith<$Res> {
  __$FootnoteDataDtoCopyWithImpl(this._self, this._then);

  final _FootnoteDataDto _self;
  final $Res Function(_FootnoteDataDto) _then;

/// Create a copy of FootnoteDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? runs = null,Object? href = null,Object? isTargetOnPage = null,}) {
  return _then(_FootnoteDataDto(
runs: null == runs ? _self._runs : runs // ignore: cast_nullable_to_non_nullable
as List<RubyRunDto>,href: null == href ? _self.href : href // ignore: cast_nullable_to_non_nullable
as String,isTargetOnPage: null == isTargetOnPage ? _self.isTargetOnPage : isTargetOnPage // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
