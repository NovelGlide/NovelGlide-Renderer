// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_read_aloud_page_turn_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderReadAloudPageTurnDto {

 int get offset; String get pageStartCfi;
/// Create a copy of ReaderReadAloudPageTurnDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderReadAloudPageTurnDtoCopyWith<ReaderReadAloudPageTurnDto> get copyWith => _$ReaderReadAloudPageTurnDtoCopyWithImpl<ReaderReadAloudPageTurnDto>(this as ReaderReadAloudPageTurnDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderReadAloudPageTurnDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderReadAloudPageTurnDto&&(identical(other.offset, _this.offset) || other.offset == _this.offset)&&(identical(other.pageStartCfi, _this.pageStartCfi) || other.pageStartCfi == _this.pageStartCfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderReadAloudPageTurnDto;
  return Object.hash(runtimeType,_this.offset,_this.pageStartCfi);
}

@override
String toString() {
  final _this = this as ReaderReadAloudPageTurnDto;
  return 'ReaderReadAloudPageTurnDto(offset: ${_this.offset}, pageStartCfi: ${_this.pageStartCfi})';
}


}

/// @nodoc
abstract mixin class $ReaderReadAloudPageTurnDtoCopyWith<$Res>  {
  factory $ReaderReadAloudPageTurnDtoCopyWith(ReaderReadAloudPageTurnDto value, $Res Function(ReaderReadAloudPageTurnDto) _then) = _$ReaderReadAloudPageTurnDtoCopyWithImpl;
@useResult
$Res call({
 int offset, String pageStartCfi
});




}
/// @nodoc
class _$ReaderReadAloudPageTurnDtoCopyWithImpl<$Res>
    implements $ReaderReadAloudPageTurnDtoCopyWith<$Res> {
  _$ReaderReadAloudPageTurnDtoCopyWithImpl(this._self, this._then);

  final ReaderReadAloudPageTurnDto _self;
  final $Res Function(ReaderReadAloudPageTurnDto) _then;

/// Create a copy of ReaderReadAloudPageTurnDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? offset = null,Object? pageStartCfi = null,}) {
  return _then(ReaderReadAloudPageTurnDto(
offset: null == offset ? _self.offset : offset // ignore: cast_nullable_to_non_nullable
as int,pageStartCfi: null == pageStartCfi ? _self.pageStartCfi : pageStartCfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderReadAloudPageTurnDto].
extension ReaderReadAloudPageTurnDtoPatterns on ReaderReadAloudPageTurnDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderReadAloudPageTurnDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderReadAloudPageTurnDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderReadAloudPageTurnDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudPageTurnDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderReadAloudPageTurnDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderReadAloudPageTurnDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int offset,  String pageStartCfi)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderReadAloudPageTurnDto() when $default != null:
return $default(_that.offset,_that.pageStartCfi);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int offset,  String pageStartCfi)  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudPageTurnDto():
return $default(_that.offset,_that.pageStartCfi);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int offset,  String pageStartCfi)?  $default,) {final _that = this;
switch (_that) {
case _ReaderReadAloudPageTurnDto() when $default != null:
return $default(_that.offset,_that.pageStartCfi);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderReadAloudPageTurnDto extends ReaderReadAloudPageTurnDto {
  const _ReaderReadAloudPageTurnDto({required this.offset, required this.pageStartCfi}): super._();
  factory _ReaderReadAloudPageTurnDto.fromJson(Map<String, dynamic> json) => _$ReaderReadAloudPageTurnDtoFromJson(json);

@override final  int offset;
@override final  String pageStartCfi;

/// Create a copy of ReaderReadAloudPageTurnDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderReadAloudPageTurnDtoCopyWith<_ReaderReadAloudPageTurnDto> get copyWith => __$ReaderReadAloudPageTurnDtoCopyWithImpl<_ReaderReadAloudPageTurnDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderReadAloudPageTurnDto&&(identical(other.offset, offset) || other.offset == offset)&&(identical(other.pageStartCfi, pageStartCfi) || other.pageStartCfi == pageStartCfi));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,offset,pageStartCfi);
}

@override
String toString() {
    return 'ReaderReadAloudPageTurnDto(offset: $offset, pageStartCfi: $pageStartCfi)';
}


}

/// @nodoc
abstract mixin class _$ReaderReadAloudPageTurnDtoCopyWith<$Res> implements $ReaderReadAloudPageTurnDtoCopyWith<$Res> {
  factory _$ReaderReadAloudPageTurnDtoCopyWith(_ReaderReadAloudPageTurnDto value, $Res Function(_ReaderReadAloudPageTurnDto) _then) = __$ReaderReadAloudPageTurnDtoCopyWithImpl;
@override @useResult
$Res call({
 int offset, String pageStartCfi
});




}
/// @nodoc
class __$ReaderReadAloudPageTurnDtoCopyWithImpl<$Res>
    implements _$ReaderReadAloudPageTurnDtoCopyWith<$Res> {
  __$ReaderReadAloudPageTurnDtoCopyWithImpl(this._self, this._then);

  final _ReaderReadAloudPageTurnDto _self;
  final $Res Function(_ReaderReadAloudPageTurnDto) _then;

/// Create a copy of ReaderReadAloudPageTurnDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? offset = null,Object? pageStartCfi = null,}) {
  return _then(_ReaderReadAloudPageTurnDto(
offset: null == offset ? _self.offset : offset // ignore: cast_nullable_to_non_nullable
as int,pageStartCfi: null == pageStartCfi ? _self.pageStartCfi : pageStartCfi // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
