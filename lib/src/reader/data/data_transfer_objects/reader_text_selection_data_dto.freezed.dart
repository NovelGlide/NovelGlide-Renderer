// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_text_selection_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderTextSelectionDataDto {

@ReaderEpubCfiConverter() EpubCfi get startCfi;@ReaderEpubCfiConverter() EpubCfi get endCfi; String get text;
/// Create a copy of ReaderTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderTextSelectionDataDtoCopyWith<ReaderTextSelectionDataDto> get copyWith => _$ReaderTextSelectionDataDtoCopyWithImpl<ReaderTextSelectionDataDto>(this as ReaderTextSelectionDataDto, _$identity);

  /// Serializes this ReaderTextSelectionDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderTextSelectionDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderTextSelectionDataDto&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.text, _this.text) || other.text == _this.text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderTextSelectionDataDto;
  return Object.hash(runtimeType,_this.startCfi,_this.endCfi,_this.text);
}

@override
String toString() {
  final _this = this as ReaderTextSelectionDataDto;
  return 'ReaderTextSelectionDataDto(startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, text: ${_this.text})';
}


}

/// @nodoc
abstract mixin class $ReaderTextSelectionDataDtoCopyWith<$Res>  {
  factory $ReaderTextSelectionDataDtoCopyWith(ReaderTextSelectionDataDto value, $Res Function(ReaderTextSelectionDataDto) _then) = _$ReaderTextSelectionDataDtoCopyWithImpl;
@useResult
$Res call({
@ReaderEpubCfiConverter() EpubCfi startCfi,@ReaderEpubCfiConverter() EpubCfi endCfi, String text
});




}
/// @nodoc
class _$ReaderTextSelectionDataDtoCopyWithImpl<$Res>
    implements $ReaderTextSelectionDataDtoCopyWith<$Res> {
  _$ReaderTextSelectionDataDtoCopyWithImpl(this._self, this._then);

  final ReaderTextSelectionDataDto _self;
  final $Res Function(ReaderTextSelectionDataDto) _then;

/// Create a copy of ReaderTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? startCfi = null,Object? endCfi = null,Object? text = null,}) {
  return _then(ReaderTextSelectionDataDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as EpubCfi,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as EpubCfi,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderTextSelectionDataDto].
extension ReaderTextSelectionDataDtoPatterns on ReaderTextSelectionDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderTextSelectionDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderTextSelectionDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderTextSelectionDataDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderTextSelectionDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderTextSelectionDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderTextSelectionDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@ReaderEpubCfiConverter()  EpubCfi startCfi, @ReaderEpubCfiConverter()  EpubCfi endCfi,  String text)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderTextSelectionDataDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.text);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@ReaderEpubCfiConverter()  EpubCfi startCfi, @ReaderEpubCfiConverter()  EpubCfi endCfi,  String text)  $default,) {final _that = this;
switch (_that) {
case _ReaderTextSelectionDataDto():
return $default(_that.startCfi,_that.endCfi,_that.text);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@ReaderEpubCfiConverter()  EpubCfi startCfi, @ReaderEpubCfiConverter()  EpubCfi endCfi,  String text)?  $default,) {final _that = this;
switch (_that) {
case _ReaderTextSelectionDataDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.text);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReaderTextSelectionDataDto extends ReaderTextSelectionDataDto {
  const _ReaderTextSelectionDataDto({@ReaderEpubCfiConverter() required this.startCfi, @ReaderEpubCfiConverter() required this.endCfi, required this.text}): super._();
  factory _ReaderTextSelectionDataDto.fromJson(Map<String, dynamic> json) => _$ReaderTextSelectionDataDtoFromJson(json);

@override@ReaderEpubCfiConverter() final  EpubCfi startCfi;
@override@ReaderEpubCfiConverter() final  EpubCfi endCfi;
@override final  String text;

/// Create a copy of ReaderTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderTextSelectionDataDtoCopyWith<_ReaderTextSelectionDataDto> get copyWith => __$ReaderTextSelectionDataDtoCopyWithImpl<_ReaderTextSelectionDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderTextSelectionDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderTextSelectionDataDto&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.text, text) || other.text == text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,startCfi,endCfi,text);
}

@override
String toString() {
    return 'ReaderTextSelectionDataDto(startCfi: $startCfi, endCfi: $endCfi, text: $text)';
}


}

/// @nodoc
abstract mixin class _$ReaderTextSelectionDataDtoCopyWith<$Res> implements $ReaderTextSelectionDataDtoCopyWith<$Res> {
  factory _$ReaderTextSelectionDataDtoCopyWith(_ReaderTextSelectionDataDto value, $Res Function(_ReaderTextSelectionDataDto) _then) = __$ReaderTextSelectionDataDtoCopyWithImpl;
@override @useResult
$Res call({
@ReaderEpubCfiConverter() EpubCfi startCfi,@ReaderEpubCfiConverter() EpubCfi endCfi, String text
});




}
/// @nodoc
class __$ReaderTextSelectionDataDtoCopyWithImpl<$Res>
    implements _$ReaderTextSelectionDataDtoCopyWith<$Res> {
  __$ReaderTextSelectionDataDtoCopyWithImpl(this._self, this._then);

  final _ReaderTextSelectionDataDto _self;
  final $Res Function(_ReaderTextSelectionDataDto) _then;

/// Create a copy of ReaderTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? startCfi = null,Object? endCfi = null,Object? text = null,}) {
  return _then(_ReaderTextSelectionDataDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as EpubCfi,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as EpubCfi,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
