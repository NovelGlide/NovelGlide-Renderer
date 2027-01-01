// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'screen_reader_page_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ScreenReaderPageDto {

 int get offset; int get sectionIndex; int get page; List<ScreenReaderPieceDto> get pieces;
/// Create a copy of ScreenReaderPageDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ScreenReaderPageDtoCopyWith<ScreenReaderPageDto> get copyWith => _$ScreenReaderPageDtoCopyWithImpl<ScreenReaderPageDto>(this as ScreenReaderPageDto, _$identity);

  /// Serializes this ScreenReaderPageDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ScreenReaderPageDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ScreenReaderPageDto&&(identical(other.offset, _this.offset) || other.offset == _this.offset)&&(identical(other.sectionIndex, _this.sectionIndex) || other.sectionIndex == _this.sectionIndex)&&(identical(other.page, _this.page) || other.page == _this.page)&&const DeepCollectionEquality().equals(other.pieces, _this.pieces));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ScreenReaderPageDto;
  return Object.hash(runtimeType,_this.offset,_this.sectionIndex,_this.page,const DeepCollectionEquality().hash(_this.pieces));
}

@override
String toString() {
  final _this = this as ScreenReaderPageDto;
  return 'ScreenReaderPageDto(offset: ${_this.offset}, sectionIndex: ${_this.sectionIndex}, page: ${_this.page}, pieces: ${_this.pieces})';
}


}

/// @nodoc
abstract mixin class $ScreenReaderPageDtoCopyWith<$Res>  {
  factory $ScreenReaderPageDtoCopyWith(ScreenReaderPageDto value, $Res Function(ScreenReaderPageDto) _then) = _$ScreenReaderPageDtoCopyWithImpl;
@useResult
$Res call({
 int offset, int sectionIndex, int page, List<ScreenReaderPieceDto> pieces
});




}
/// @nodoc
class _$ScreenReaderPageDtoCopyWithImpl<$Res>
    implements $ScreenReaderPageDtoCopyWith<$Res> {
  _$ScreenReaderPageDtoCopyWithImpl(this._self, this._then);

  final ScreenReaderPageDto _self;
  final $Res Function(ScreenReaderPageDto) _then;

/// Create a copy of ScreenReaderPageDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? offset = null,Object? sectionIndex = null,Object? page = null,Object? pieces = null,}) {
  return _then(ScreenReaderPageDto(
offset: null == offset ? _self.offset : offset // ignore: cast_nullable_to_non_nullable
as int,sectionIndex: null == sectionIndex ? _self.sectionIndex : sectionIndex // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,pieces: null == pieces ? _self.pieces : pieces // ignore: cast_nullable_to_non_nullable
as List<ScreenReaderPieceDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [ScreenReaderPageDto].
extension ScreenReaderPageDtoPatterns on ScreenReaderPageDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ScreenReaderPageDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ScreenReaderPageDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ScreenReaderPageDto value)  $default,){
final _that = this;
switch (_that) {
case _ScreenReaderPageDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ScreenReaderPageDto value)?  $default,){
final _that = this;
switch (_that) {
case _ScreenReaderPageDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int offset,  int sectionIndex,  int page,  List<ScreenReaderPieceDto> pieces)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ScreenReaderPageDto() when $default != null:
return $default(_that.offset,_that.sectionIndex,_that.page,_that.pieces);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int offset,  int sectionIndex,  int page,  List<ScreenReaderPieceDto> pieces)  $default,) {final _that = this;
switch (_that) {
case _ScreenReaderPageDto():
return $default(_that.offset,_that.sectionIndex,_that.page,_that.pieces);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int offset,  int sectionIndex,  int page,  List<ScreenReaderPieceDto> pieces)?  $default,) {final _that = this;
switch (_that) {
case _ScreenReaderPageDto() when $default != null:
return $default(_that.offset,_that.sectionIndex,_that.page,_that.pieces);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ScreenReaderPageDto extends ScreenReaderPageDto {
  const _ScreenReaderPageDto({required this.offset, required this.sectionIndex, required this.page, required  List<ScreenReaderPieceDto> pieces}): _pieces = pieces,super._();
  factory _ScreenReaderPageDto.fromJson(Map<String, dynamic> json) => _$ScreenReaderPageDtoFromJson(json);

@override final  int offset;
@override final  int sectionIndex;
@override final  int page;
 final  List<ScreenReaderPieceDto> _pieces;
@override List<ScreenReaderPieceDto> get pieces {
  if (_pieces is EqualUnmodifiableListView) return _pieces;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_pieces);
}


/// Create a copy of ScreenReaderPageDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ScreenReaderPageDtoCopyWith<_ScreenReaderPageDto> get copyWith => __$ScreenReaderPageDtoCopyWithImpl<_ScreenReaderPageDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ScreenReaderPageDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ScreenReaderPageDto&&(identical(other.offset, offset) || other.offset == offset)&&(identical(other.sectionIndex, sectionIndex) || other.sectionIndex == sectionIndex)&&(identical(other.page, page) || other.page == page)&&const DeepCollectionEquality().equals(other.pieces, _pieces));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,offset,sectionIndex,page,const DeepCollectionEquality().hash(_pieces));
}

@override
String toString() {
    return 'ScreenReaderPageDto(offset: $offset, sectionIndex: $sectionIndex, page: $page, pieces: $pieces)';
}


}

/// @nodoc
abstract mixin class _$ScreenReaderPageDtoCopyWith<$Res> implements $ScreenReaderPageDtoCopyWith<$Res> {
  factory _$ScreenReaderPageDtoCopyWith(_ScreenReaderPageDto value, $Res Function(_ScreenReaderPageDto) _then) = __$ScreenReaderPageDtoCopyWithImpl;
@override @useResult
$Res call({
 int offset, int sectionIndex, int page, List<ScreenReaderPieceDto> pieces
});




}
/// @nodoc
class __$ScreenReaderPageDtoCopyWithImpl<$Res>
    implements _$ScreenReaderPageDtoCopyWith<$Res> {
  __$ScreenReaderPageDtoCopyWithImpl(this._self, this._then);

  final _ScreenReaderPageDto _self;
  final $Res Function(_ScreenReaderPageDto) _then;

/// Create a copy of ScreenReaderPageDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? offset = null,Object? sectionIndex = null,Object? page = null,Object? pieces = null,}) {
  return _then(_ScreenReaderPageDto(
offset: null == offset ? _self.offset : offset // ignore: cast_nullable_to_non_nullable
as int,sectionIndex: null == sectionIndex ? _self.sectionIndex : sectionIndex // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,pieces: null == pieces ? _self._pieces : pieces // ignore: cast_nullable_to_non_nullable
as List<ScreenReaderPieceDto>,
  ));
}


}

// dart format on
