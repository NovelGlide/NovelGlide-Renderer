// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reading_position_state_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadingPositionStateDataDto {

 String? get breadcrumb; String? get chapterIdentifier;@BridgeEpubCfiConverter() EpubCfiEntity? get startCfi; int? get chapterCurrentPage; int? get chapterTotalPage;@JsonKey(defaultValue: false) bool? get atStart;@JsonKey(defaultValue: false) bool? get atEnd;@JsonKey(defaultValue: 1) int? get actualColumnCount; bool? get canSpread; double? get bookFraction;@BridgeEpubCfiConverter() List<EpubCfiEntity>? get pageCfis;@JsonKey(defaultValue: false) bool? get isFixedLayout;@JsonKey(defaultValue: false) bool? get isRtl;
/// Create a copy of ReadingPositionStateDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadingPositionStateDataDtoCopyWith<ReadingPositionStateDataDto> get copyWith => _$ReadingPositionStateDataDtoCopyWithImpl<ReadingPositionStateDataDto>(this as ReadingPositionStateDataDto, _$identity);

  /// Serializes this ReadingPositionStateDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReadingPositionStateDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadingPositionStateDataDto&&(identical(other.breadcrumb, _this.breadcrumb) || other.breadcrumb == _this.breadcrumb)&&(identical(other.chapterIdentifier, _this.chapterIdentifier) || other.chapterIdentifier == _this.chapterIdentifier)&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.chapterCurrentPage, _this.chapterCurrentPage) || other.chapterCurrentPage == _this.chapterCurrentPage)&&(identical(other.chapterTotalPage, _this.chapterTotalPage) || other.chapterTotalPage == _this.chapterTotalPage)&&(identical(other.atStart, _this.atStart) || other.atStart == _this.atStart)&&(identical(other.atEnd, _this.atEnd) || other.atEnd == _this.atEnd)&&(identical(other.actualColumnCount, _this.actualColumnCount) || other.actualColumnCount == _this.actualColumnCount)&&(identical(other.canSpread, _this.canSpread) || other.canSpread == _this.canSpread)&&(identical(other.bookFraction, _this.bookFraction) || other.bookFraction == _this.bookFraction)&&const DeepCollectionEquality().equals(other.pageCfis, _this.pageCfis)&&(identical(other.isFixedLayout, _this.isFixedLayout) || other.isFixedLayout == _this.isFixedLayout)&&(identical(other.isRtl, _this.isRtl) || other.isRtl == _this.isRtl));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadingPositionStateDataDto;
  return Object.hash(runtimeType,_this.breadcrumb,_this.chapterIdentifier,_this.startCfi,_this.chapterCurrentPage,_this.chapterTotalPage,_this.atStart,_this.atEnd,_this.actualColumnCount,_this.canSpread,_this.bookFraction,const DeepCollectionEquality().hash(_this.pageCfis),_this.isFixedLayout,_this.isRtl);
}

@override
String toString() {
  final _this = this as ReadingPositionStateDataDto;
  return 'ReadingPositionStateDataDto(breadcrumb: ${_this.breadcrumb}, chapterIdentifier: ${_this.chapterIdentifier}, startCfi: ${_this.startCfi}, chapterCurrentPage: ${_this.chapterCurrentPage}, chapterTotalPage: ${_this.chapterTotalPage}, atStart: ${_this.atStart}, atEnd: ${_this.atEnd}, actualColumnCount: ${_this.actualColumnCount}, canSpread: ${_this.canSpread}, bookFraction: ${_this.bookFraction}, pageCfis: ${_this.pageCfis}, isFixedLayout: ${_this.isFixedLayout}, isRtl: ${_this.isRtl})';
}


}

/// @nodoc
abstract mixin class $ReadingPositionStateDataDtoCopyWith<$Res>  {
  factory $ReadingPositionStateDataDtoCopyWith(ReadingPositionStateDataDto value, $Res Function(ReadingPositionStateDataDto) _then) = _$ReadingPositionStateDataDtoCopyWithImpl;
@useResult
$Res call({
 String? breadcrumb, String? chapterIdentifier,@BridgeEpubCfiConverter() EpubCfiEntity? startCfi, int? chapterCurrentPage, int? chapterTotalPage,@JsonKey(defaultValue: false) bool? atStart,@JsonKey(defaultValue: false) bool? atEnd,@JsonKey(defaultValue: 1) int? actualColumnCount, bool? canSpread, double? bookFraction,@BridgeEpubCfiConverter() List<EpubCfiEntity>? pageCfis,@JsonKey(defaultValue: false) bool? isFixedLayout,@JsonKey(defaultValue: false) bool? isRtl
});




}
/// @nodoc
class _$ReadingPositionStateDataDtoCopyWithImpl<$Res>
    implements $ReadingPositionStateDataDtoCopyWith<$Res> {
  _$ReadingPositionStateDataDtoCopyWithImpl(this._self, this._then);

  final ReadingPositionStateDataDto _self;
  final $Res Function(ReadingPositionStateDataDto) _then;

/// Create a copy of ReadingPositionStateDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? breadcrumb = freezed,Object? chapterIdentifier = freezed,Object? startCfi = freezed,Object? chapterCurrentPage = freezed,Object? chapterTotalPage = freezed,Object? atStart = freezed,Object? atEnd = freezed,Object? actualColumnCount = freezed,Object? canSpread = freezed,Object? bookFraction = freezed,Object? pageCfis = freezed,Object? isFixedLayout = freezed,Object? isRtl = freezed,}) {
  return _then(ReadingPositionStateDataDto(
breadcrumb: freezed == breadcrumb ? _self.breadcrumb : breadcrumb // ignore: cast_nullable_to_non_nullable
as String?,chapterIdentifier: freezed == chapterIdentifier ? _self.chapterIdentifier : chapterIdentifier // ignore: cast_nullable_to_non_nullable
as String?,startCfi: freezed == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity?,chapterCurrentPage: freezed == chapterCurrentPage ? _self.chapterCurrentPage : chapterCurrentPage // ignore: cast_nullable_to_non_nullable
as int?,chapterTotalPage: freezed == chapterTotalPage ? _self.chapterTotalPage : chapterTotalPage // ignore: cast_nullable_to_non_nullable
as int?,atStart: freezed == atStart ? _self.atStart : atStart // ignore: cast_nullable_to_non_nullable
as bool?,atEnd: freezed == atEnd ? _self.atEnd : atEnd // ignore: cast_nullable_to_non_nullable
as bool?,actualColumnCount: freezed == actualColumnCount ? _self.actualColumnCount : actualColumnCount // ignore: cast_nullable_to_non_nullable
as int?,canSpread: freezed == canSpread ? _self.canSpread : canSpread // ignore: cast_nullable_to_non_nullable
as bool?,bookFraction: freezed == bookFraction ? _self.bookFraction : bookFraction // ignore: cast_nullable_to_non_nullable
as double?,pageCfis: freezed == pageCfis ? _self.pageCfis : pageCfis // ignore: cast_nullable_to_non_nullable
as List<EpubCfiEntity>?,isFixedLayout: freezed == isFixedLayout ? _self.isFixedLayout : isFixedLayout // ignore: cast_nullable_to_non_nullable
as bool?,isRtl: freezed == isRtl ? _self.isRtl : isRtl // ignore: cast_nullable_to_non_nullable
as bool?,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadingPositionStateDataDto].
extension ReadingPositionStateDataDtoPatterns on ReadingPositionStateDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadingPositionStateDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadingPositionStateDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadingPositionStateDataDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadingPositionStateDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadingPositionStateDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadingPositionStateDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String? breadcrumb,  String? chapterIdentifier, @BridgeEpubCfiConverter()  EpubCfiEntity? startCfi,  int? chapterCurrentPage,  int? chapterTotalPage, @JsonKey(defaultValue: false)  bool? atStart, @JsonKey(defaultValue: false)  bool? atEnd, @JsonKey(defaultValue: 1)  int? actualColumnCount,  bool? canSpread,  double? bookFraction, @BridgeEpubCfiConverter()  List<EpubCfiEntity>? pageCfis, @JsonKey(defaultValue: false)  bool? isFixedLayout, @JsonKey(defaultValue: false)  bool? isRtl)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadingPositionStateDataDto() when $default != null:
return $default(_that.breadcrumb,_that.chapterIdentifier,_that.startCfi,_that.chapterCurrentPage,_that.chapterTotalPage,_that.atStart,_that.atEnd,_that.actualColumnCount,_that.canSpread,_that.bookFraction,_that.pageCfis,_that.isFixedLayout,_that.isRtl);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String? breadcrumb,  String? chapterIdentifier, @BridgeEpubCfiConverter()  EpubCfiEntity? startCfi,  int? chapterCurrentPage,  int? chapterTotalPage, @JsonKey(defaultValue: false)  bool? atStart, @JsonKey(defaultValue: false)  bool? atEnd, @JsonKey(defaultValue: 1)  int? actualColumnCount,  bool? canSpread,  double? bookFraction, @BridgeEpubCfiConverter()  List<EpubCfiEntity>? pageCfis, @JsonKey(defaultValue: false)  bool? isFixedLayout, @JsonKey(defaultValue: false)  bool? isRtl)  $default,) {final _that = this;
switch (_that) {
case _ReadingPositionStateDataDto():
return $default(_that.breadcrumb,_that.chapterIdentifier,_that.startCfi,_that.chapterCurrentPage,_that.chapterTotalPage,_that.atStart,_that.atEnd,_that.actualColumnCount,_that.canSpread,_that.bookFraction,_that.pageCfis,_that.isFixedLayout,_that.isRtl);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String? breadcrumb,  String? chapterIdentifier, @BridgeEpubCfiConverter()  EpubCfiEntity? startCfi,  int? chapterCurrentPage,  int? chapterTotalPage, @JsonKey(defaultValue: false)  bool? atStart, @JsonKey(defaultValue: false)  bool? atEnd, @JsonKey(defaultValue: 1)  int? actualColumnCount,  bool? canSpread,  double? bookFraction, @BridgeEpubCfiConverter()  List<EpubCfiEntity>? pageCfis, @JsonKey(defaultValue: false)  bool? isFixedLayout, @JsonKey(defaultValue: false)  bool? isRtl)?  $default,) {final _that = this;
switch (_that) {
case _ReadingPositionStateDataDto() when $default != null:
return $default(_that.breadcrumb,_that.chapterIdentifier,_that.startCfi,_that.chapterCurrentPage,_that.chapterTotalPage,_that.atStart,_that.atEnd,_that.actualColumnCount,_that.canSpread,_that.bookFraction,_that.pageCfis,_that.isFixedLayout,_that.isRtl);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReadingPositionStateDataDto extends ReadingPositionStateDataDto {
  const _ReadingPositionStateDataDto({this.breadcrumb, this.chapterIdentifier, @BridgeEpubCfiConverter() this.startCfi, this.chapterCurrentPage, this.chapterTotalPage, @JsonKey(defaultValue: false) this.atStart, @JsonKey(defaultValue: false) this.atEnd, @JsonKey(defaultValue: 1) this.actualColumnCount, this.canSpread, this.bookFraction, @BridgeEpubCfiConverter()  List<EpubCfiEntity>? pageCfis, @JsonKey(defaultValue: false) this.isFixedLayout, @JsonKey(defaultValue: false) this.isRtl}): _pageCfis = pageCfis,super._();
  factory _ReadingPositionStateDataDto.fromJson(Map<String, dynamic> json) => _$ReadingPositionStateDataDtoFromJson(json);

@override final  String? breadcrumb;
@override final  String? chapterIdentifier;
@override@BridgeEpubCfiConverter() final  EpubCfiEntity? startCfi;
@override final  int? chapterCurrentPage;
@override final  int? chapterTotalPage;
@override@JsonKey(defaultValue: false) final  bool? atStart;
@override@JsonKey(defaultValue: false) final  bool? atEnd;
@override@JsonKey(defaultValue: 1) final  int? actualColumnCount;
@override final  bool? canSpread;
@override final  double? bookFraction;
 final  List<EpubCfiEntity>? _pageCfis;
@override@BridgeEpubCfiConverter() List<EpubCfiEntity>? get pageCfis {
  final value = _pageCfis;
  if (value == null) return null;
  if (_pageCfis is EqualUnmodifiableListView) return _pageCfis;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(value);
}

@override@JsonKey(defaultValue: false) final  bool? isFixedLayout;
@override@JsonKey(defaultValue: false) final  bool? isRtl;

/// Create a copy of ReadingPositionStateDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadingPositionStateDataDtoCopyWith<_ReadingPositionStateDataDto> get copyWith => __$ReadingPositionStateDataDtoCopyWithImpl<_ReadingPositionStateDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReadingPositionStateDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadingPositionStateDataDto&&(identical(other.breadcrumb, breadcrumb) || other.breadcrumb == breadcrumb)&&(identical(other.chapterIdentifier, chapterIdentifier) || other.chapterIdentifier == chapterIdentifier)&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.chapterCurrentPage, chapterCurrentPage) || other.chapterCurrentPage == chapterCurrentPage)&&(identical(other.chapterTotalPage, chapterTotalPage) || other.chapterTotalPage == chapterTotalPage)&&(identical(other.atStart, atStart) || other.atStart == atStart)&&(identical(other.atEnd, atEnd) || other.atEnd == atEnd)&&(identical(other.actualColumnCount, actualColumnCount) || other.actualColumnCount == actualColumnCount)&&(identical(other.canSpread, canSpread) || other.canSpread == canSpread)&&(identical(other.bookFraction, bookFraction) || other.bookFraction == bookFraction)&&const DeepCollectionEquality().equals(other.pageCfis, _pageCfis)&&(identical(other.isFixedLayout, isFixedLayout) || other.isFixedLayout == isFixedLayout)&&(identical(other.isRtl, isRtl) || other.isRtl == isRtl));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,breadcrumb,chapterIdentifier,startCfi,chapterCurrentPage,chapterTotalPage,atStart,atEnd,actualColumnCount,canSpread,bookFraction,const DeepCollectionEquality().hash(_pageCfis),isFixedLayout,isRtl);
}

@override
String toString() {
    return 'ReadingPositionStateDataDto(breadcrumb: $breadcrumb, chapterIdentifier: $chapterIdentifier, startCfi: $startCfi, chapterCurrentPage: $chapterCurrentPage, chapterTotalPage: $chapterTotalPage, atStart: $atStart, atEnd: $atEnd, actualColumnCount: $actualColumnCount, canSpread: $canSpread, bookFraction: $bookFraction, pageCfis: $pageCfis, isFixedLayout: $isFixedLayout, isRtl: $isRtl)';
}


}

/// @nodoc
abstract mixin class _$ReadingPositionStateDataDtoCopyWith<$Res> implements $ReadingPositionStateDataDtoCopyWith<$Res> {
  factory _$ReadingPositionStateDataDtoCopyWith(_ReadingPositionStateDataDto value, $Res Function(_ReadingPositionStateDataDto) _then) = __$ReadingPositionStateDataDtoCopyWithImpl;
@override @useResult
$Res call({
 String? breadcrumb, String? chapterIdentifier,@BridgeEpubCfiConverter() EpubCfiEntity? startCfi, int? chapterCurrentPage, int? chapterTotalPage,@JsonKey(defaultValue: false) bool? atStart,@JsonKey(defaultValue: false) bool? atEnd,@JsonKey(defaultValue: 1) int? actualColumnCount, bool? canSpread, double? bookFraction,@BridgeEpubCfiConverter() List<EpubCfiEntity>? pageCfis,@JsonKey(defaultValue: false) bool? isFixedLayout,@JsonKey(defaultValue: false) bool? isRtl
});




}
/// @nodoc
class __$ReadingPositionStateDataDtoCopyWithImpl<$Res>
    implements _$ReadingPositionStateDataDtoCopyWith<$Res> {
  __$ReadingPositionStateDataDtoCopyWithImpl(this._self, this._then);

  final _ReadingPositionStateDataDto _self;
  final $Res Function(_ReadingPositionStateDataDto) _then;

/// Create a copy of ReadingPositionStateDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? breadcrumb = freezed,Object? chapterIdentifier = freezed,Object? startCfi = freezed,Object? chapterCurrentPage = freezed,Object? chapterTotalPage = freezed,Object? atStart = freezed,Object? atEnd = freezed,Object? actualColumnCount = freezed,Object? canSpread = freezed,Object? bookFraction = freezed,Object? pageCfis = freezed,Object? isFixedLayout = freezed,Object? isRtl = freezed,}) {
  return _then(_ReadingPositionStateDataDto(
breadcrumb: freezed == breadcrumb ? _self.breadcrumb : breadcrumb // ignore: cast_nullable_to_non_nullable
as String?,chapterIdentifier: freezed == chapterIdentifier ? _self.chapterIdentifier : chapterIdentifier // ignore: cast_nullable_to_non_nullable
as String?,startCfi: freezed == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity?,chapterCurrentPage: freezed == chapterCurrentPage ? _self.chapterCurrentPage : chapterCurrentPage // ignore: cast_nullable_to_non_nullable
as int?,chapterTotalPage: freezed == chapterTotalPage ? _self.chapterTotalPage : chapterTotalPage // ignore: cast_nullable_to_non_nullable
as int?,atStart: freezed == atStart ? _self.atStart : atStart // ignore: cast_nullable_to_non_nullable
as bool?,atEnd: freezed == atEnd ? _self.atEnd : atEnd // ignore: cast_nullable_to_non_nullable
as bool?,actualColumnCount: freezed == actualColumnCount ? _self.actualColumnCount : actualColumnCount // ignore: cast_nullable_to_non_nullable
as int?,canSpread: freezed == canSpread ? _self.canSpread : canSpread // ignore: cast_nullable_to_non_nullable
as bool?,bookFraction: freezed == bookFraction ? _self.bookFraction : bookFraction // ignore: cast_nullable_to_non_nullable
as double?,pageCfis: freezed == pageCfis ? _self._pageCfis : pageCfis // ignore: cast_nullable_to_non_nullable
as List<EpubCfiEntity>?,isFixedLayout: freezed == isFixedLayout ? _self.isFixedLayout : isFixedLayout // ignore: cast_nullable_to_non_nullable
as bool?,isRtl: freezed == isRtl ? _self.isRtl : isRtl // ignore: cast_nullable_to_non_nullable
as bool?,
  ));
}


}

// dart format on
