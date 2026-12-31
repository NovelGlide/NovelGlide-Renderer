// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'highlight_text_selection_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$HighlightTextSelectionDataDto {

@BridgeEpubCfiConverter() EpubCfiEntity get startCfi;@BridgeEpubCfiConverter() EpubCfiEntity get endCfi; String get text;
/// Create a copy of HighlightTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$HighlightTextSelectionDataDtoCopyWith<HighlightTextSelectionDataDto> get copyWith => _$HighlightTextSelectionDataDtoCopyWithImpl<HighlightTextSelectionDataDto>(this as HighlightTextSelectionDataDto, _$identity);

  /// Serializes this HighlightTextSelectionDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as HighlightTextSelectionDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is HighlightTextSelectionDataDto&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.text, _this.text) || other.text == _this.text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as HighlightTextSelectionDataDto;
  return Object.hash(runtimeType,_this.startCfi,_this.endCfi,_this.text);
}

@override
String toString() {
  final _this = this as HighlightTextSelectionDataDto;
  return 'HighlightTextSelectionDataDto(startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, text: ${_this.text})';
}


}

/// @nodoc
abstract mixin class $HighlightTextSelectionDataDtoCopyWith<$Res>  {
  factory $HighlightTextSelectionDataDtoCopyWith(HighlightTextSelectionDataDto value, $Res Function(HighlightTextSelectionDataDto) _then) = _$HighlightTextSelectionDataDtoCopyWithImpl;
@useResult
$Res call({
@BridgeEpubCfiConverter() EpubCfiEntity startCfi,@BridgeEpubCfiConverter() EpubCfiEntity endCfi, String text
});




}
/// @nodoc
class _$HighlightTextSelectionDataDtoCopyWithImpl<$Res>
    implements $HighlightTextSelectionDataDtoCopyWith<$Res> {
  _$HighlightTextSelectionDataDtoCopyWithImpl(this._self, this._then);

  final HighlightTextSelectionDataDto _self;
  final $Res Function(HighlightTextSelectionDataDto) _then;

/// Create a copy of HighlightTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? startCfi = null,Object? endCfi = null,Object? text = null,}) {
  return _then(HighlightTextSelectionDataDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [HighlightTextSelectionDataDto].
extension HighlightTextSelectionDataDtoPatterns on HighlightTextSelectionDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _HighlightTextSelectionDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _HighlightTextSelectionDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _HighlightTextSelectionDataDto value)  $default,){
final _that = this;
switch (_that) {
case _HighlightTextSelectionDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _HighlightTextSelectionDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _HighlightTextSelectionDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@BridgeEpubCfiConverter()  EpubCfiEntity startCfi, @BridgeEpubCfiConverter()  EpubCfiEntity endCfi,  String text)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _HighlightTextSelectionDataDto() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@BridgeEpubCfiConverter()  EpubCfiEntity startCfi, @BridgeEpubCfiConverter()  EpubCfiEntity endCfi,  String text)  $default,) {final _that = this;
switch (_that) {
case _HighlightTextSelectionDataDto():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@BridgeEpubCfiConverter()  EpubCfiEntity startCfi, @BridgeEpubCfiConverter()  EpubCfiEntity endCfi,  String text)?  $default,) {final _that = this;
switch (_that) {
case _HighlightTextSelectionDataDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.text);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _HighlightTextSelectionDataDto extends HighlightTextSelectionDataDto {
  const _HighlightTextSelectionDataDto({@BridgeEpubCfiConverter() required this.startCfi, @BridgeEpubCfiConverter() required this.endCfi, required this.text}): super._();
  factory _HighlightTextSelectionDataDto.fromJson(Map<String, dynamic> json) => _$HighlightTextSelectionDataDtoFromJson(json);

@override@BridgeEpubCfiConverter() final  EpubCfiEntity startCfi;
@override@BridgeEpubCfiConverter() final  EpubCfiEntity endCfi;
@override final  String text;

/// Create a copy of HighlightTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$HighlightTextSelectionDataDtoCopyWith<_HighlightTextSelectionDataDto> get copyWith => __$HighlightTextSelectionDataDtoCopyWithImpl<_HighlightTextSelectionDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$HighlightTextSelectionDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _HighlightTextSelectionDataDto&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.text, text) || other.text == text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,startCfi,endCfi,text);
}

@override
String toString() {
    return 'HighlightTextSelectionDataDto(startCfi: $startCfi, endCfi: $endCfi, text: $text)';
}


}

/// @nodoc
abstract mixin class _$HighlightTextSelectionDataDtoCopyWith<$Res> implements $HighlightTextSelectionDataDtoCopyWith<$Res> {
  factory _$HighlightTextSelectionDataDtoCopyWith(_HighlightTextSelectionDataDto value, $Res Function(_HighlightTextSelectionDataDto) _then) = __$HighlightTextSelectionDataDtoCopyWithImpl;
@override @useResult
$Res call({
@BridgeEpubCfiConverter() EpubCfiEntity startCfi,@BridgeEpubCfiConverter() EpubCfiEntity endCfi, String text
});




}
/// @nodoc
class __$HighlightTextSelectionDataDtoCopyWithImpl<$Res>
    implements _$HighlightTextSelectionDataDtoCopyWith<$Res> {
  __$HighlightTextSelectionDataDtoCopyWithImpl(this._self, this._then);

  final _HighlightTextSelectionDataDto _self;
  final $Res Function(_HighlightTextSelectionDataDto) _then;

/// Create a copy of HighlightTextSelectionDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? startCfi = null,Object? endCfi = null,Object? text = null,}) {
  return _then(_HighlightTextSelectionDataDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
