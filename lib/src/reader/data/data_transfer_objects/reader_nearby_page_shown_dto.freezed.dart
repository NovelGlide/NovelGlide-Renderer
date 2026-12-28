// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_nearby_page_shown_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderNearbyPageShownDto {

 String get requestId; String? get sectionCfi; int? get chapterCurrentPage;
/// Create a copy of ReaderNearbyPageShownDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderNearbyPageShownDtoCopyWith<ReaderNearbyPageShownDto> get copyWith => _$ReaderNearbyPageShownDtoCopyWithImpl<ReaderNearbyPageShownDto>(this as ReaderNearbyPageShownDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReaderNearbyPageShownDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderNearbyPageShownDto&&(identical(other.requestId, _this.requestId) || other.requestId == _this.requestId)&&(identical(other.sectionCfi, _this.sectionCfi) || other.sectionCfi == _this.sectionCfi)&&(identical(other.chapterCurrentPage, _this.chapterCurrentPage) || other.chapterCurrentPage == _this.chapterCurrentPage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderNearbyPageShownDto;
  return Object.hash(runtimeType,_this.requestId,_this.sectionCfi,_this.chapterCurrentPage);
}

@override
String toString() {
  final _this = this as ReaderNearbyPageShownDto;
  return 'ReaderNearbyPageShownDto(requestId: ${_this.requestId}, sectionCfi: ${_this.sectionCfi}, chapterCurrentPage: ${_this.chapterCurrentPage})';
}


}

/// @nodoc
abstract mixin class $ReaderNearbyPageShownDtoCopyWith<$Res>  {
  factory $ReaderNearbyPageShownDtoCopyWith(ReaderNearbyPageShownDto value, $Res Function(ReaderNearbyPageShownDto) _then) = _$ReaderNearbyPageShownDtoCopyWithImpl;
@useResult
$Res call({
 String requestId, String? sectionCfi, int? chapterCurrentPage
});




}
/// @nodoc
class _$ReaderNearbyPageShownDtoCopyWithImpl<$Res>
    implements $ReaderNearbyPageShownDtoCopyWith<$Res> {
  _$ReaderNearbyPageShownDtoCopyWithImpl(this._self, this._then);

  final ReaderNearbyPageShownDto _self;
  final $Res Function(ReaderNearbyPageShownDto) _then;

/// Create a copy of ReaderNearbyPageShownDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requestId = null,Object? sectionCfi = freezed,Object? chapterCurrentPage = freezed,}) {
  return _then(ReaderNearbyPageShownDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionCfi: freezed == sectionCfi ? _self.sectionCfi : sectionCfi // ignore: cast_nullable_to_non_nullable
as String?,chapterCurrentPage: freezed == chapterCurrentPage ? _self.chapterCurrentPage : chapterCurrentPage // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderNearbyPageShownDto].
extension ReaderNearbyPageShownDtoPatterns on ReaderNearbyPageShownDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderNearbyPageShownDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderNearbyPageShownDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderNearbyPageShownDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderNearbyPageShownDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderNearbyPageShownDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderNearbyPageShownDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String requestId,  String? sectionCfi,  int? chapterCurrentPage)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderNearbyPageShownDto() when $default != null:
return $default(_that.requestId,_that.sectionCfi,_that.chapterCurrentPage);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String requestId,  String? sectionCfi,  int? chapterCurrentPage)  $default,) {final _that = this;
switch (_that) {
case _ReaderNearbyPageShownDto():
return $default(_that.requestId,_that.sectionCfi,_that.chapterCurrentPage);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String requestId,  String? sectionCfi,  int? chapterCurrentPage)?  $default,) {final _that = this;
switch (_that) {
case _ReaderNearbyPageShownDto() when $default != null:
return $default(_that.requestId,_that.sectionCfi,_that.chapterCurrentPage);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReaderNearbyPageShownDto implements ReaderNearbyPageShownDto {
  const _ReaderNearbyPageShownDto({required this.requestId, required this.sectionCfi, required this.chapterCurrentPage});
  factory _ReaderNearbyPageShownDto.fromJson(Map<String, dynamic> json) => _$ReaderNearbyPageShownDtoFromJson(json);

@override final  String requestId;
@override final  String? sectionCfi;
@override final  int? chapterCurrentPage;

/// Create a copy of ReaderNearbyPageShownDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderNearbyPageShownDtoCopyWith<_ReaderNearbyPageShownDto> get copyWith => __$ReaderNearbyPageShownDtoCopyWithImpl<_ReaderNearbyPageShownDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderNearbyPageShownDto&&(identical(other.requestId, requestId) || other.requestId == requestId)&&(identical(other.sectionCfi, sectionCfi) || other.sectionCfi == sectionCfi)&&(identical(other.chapterCurrentPage, chapterCurrentPage) || other.chapterCurrentPage == chapterCurrentPage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,requestId,sectionCfi,chapterCurrentPage);
}

@override
String toString() {
    return 'ReaderNearbyPageShownDto(requestId: $requestId, sectionCfi: $sectionCfi, chapterCurrentPage: $chapterCurrentPage)';
}


}

/// @nodoc
abstract mixin class _$ReaderNearbyPageShownDtoCopyWith<$Res> implements $ReaderNearbyPageShownDtoCopyWith<$Res> {
  factory _$ReaderNearbyPageShownDtoCopyWith(_ReaderNearbyPageShownDto value, $Res Function(_ReaderNearbyPageShownDto) _then) = __$ReaderNearbyPageShownDtoCopyWithImpl;
@override @useResult
$Res call({
 String requestId, String? sectionCfi, int? chapterCurrentPage
});




}
/// @nodoc
class __$ReaderNearbyPageShownDtoCopyWithImpl<$Res>
    implements _$ReaderNearbyPageShownDtoCopyWith<$Res> {
  __$ReaderNearbyPageShownDtoCopyWithImpl(this._self, this._then);

  final _ReaderNearbyPageShownDto _self;
  final $Res Function(_ReaderNearbyPageShownDto) _then;

/// Create a copy of ReaderNearbyPageShownDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requestId = null,Object? sectionCfi = freezed,Object? chapterCurrentPage = freezed,}) {
  return _then(_ReaderNearbyPageShownDto(
requestId: null == requestId ? _self.requestId : requestId // ignore: cast_nullable_to_non_nullable
as String,sectionCfi: freezed == sectionCfi ? _self.sectionCfi : sectionCfi // ignore: cast_nullable_to_non_nullable
as String?,chapterCurrentPage: freezed == chapterCurrentPage ? _self.chapterCurrentPage : chapterCurrentPage // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}


}

// dart format on
