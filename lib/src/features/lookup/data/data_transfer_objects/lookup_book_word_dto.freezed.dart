// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'lookup_book_word_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$LookupBookWordDto {

 String get text; List<String> get forms;
/// Create a copy of LookupBookWordDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$LookupBookWordDtoCopyWith<LookupBookWordDto> get copyWith => _$LookupBookWordDtoCopyWithImpl<LookupBookWordDto>(this as LookupBookWordDto, _$identity);

  /// Serializes this LookupBookWordDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as LookupBookWordDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is LookupBookWordDto&&(identical(other.text, _this.text) || other.text == _this.text)&&const DeepCollectionEquality().equals(other.forms, _this.forms));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as LookupBookWordDto;
  return Object.hash(runtimeType,_this.text,const DeepCollectionEquality().hash(_this.forms));
}

@override
String toString() {
  final _this = this as LookupBookWordDto;
  return 'LookupBookWordDto(text: ${_this.text}, forms: ${_this.forms})';
}


}

/// @nodoc
abstract mixin class $LookupBookWordDtoCopyWith<$Res>  {
  factory $LookupBookWordDtoCopyWith(LookupBookWordDto value, $Res Function(LookupBookWordDto) _then) = _$LookupBookWordDtoCopyWithImpl;
@useResult
$Res call({
 String text, List<String> forms
});




}
/// @nodoc
class _$LookupBookWordDtoCopyWithImpl<$Res>
    implements $LookupBookWordDtoCopyWith<$Res> {
  _$LookupBookWordDtoCopyWithImpl(this._self, this._then);

  final LookupBookWordDto _self;
  final $Res Function(LookupBookWordDto) _then;

/// Create a copy of LookupBookWordDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? text = null,Object? forms = null,}) {
  return _then(LookupBookWordDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,forms: null == forms ? _self.forms : forms // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}

}


/// Adds pattern-matching-related methods to [LookupBookWordDto].
extension LookupBookWordDtoPatterns on LookupBookWordDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _LookupBookWordDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _LookupBookWordDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _LookupBookWordDto value)  $default,){
final _that = this;
switch (_that) {
case _LookupBookWordDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _LookupBookWordDto value)?  $default,){
final _that = this;
switch (_that) {
case _LookupBookWordDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String text,  List<String> forms)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _LookupBookWordDto() when $default != null:
return $default(_that.text,_that.forms);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String text,  List<String> forms)  $default,) {final _that = this;
switch (_that) {
case _LookupBookWordDto():
return $default(_that.text,_that.forms);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String text,  List<String> forms)?  $default,) {final _that = this;
switch (_that) {
case _LookupBookWordDto() when $default != null:
return $default(_that.text,_that.forms);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _LookupBookWordDto extends LookupBookWordDto {
  const _LookupBookWordDto({required this.text,  List<String> forms = const <String>[]}): _forms = forms,super._();
  factory _LookupBookWordDto.fromJson(Map<String, dynamic> json) => _$LookupBookWordDtoFromJson(json);

@override final  String text;
 final  List<String> _forms;
@override@JsonKey() List<String> get forms {
  if (_forms is EqualUnmodifiableListView) return _forms;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_forms);
}


/// Create a copy of LookupBookWordDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$LookupBookWordDtoCopyWith<_LookupBookWordDto> get copyWith => __$LookupBookWordDtoCopyWithImpl<_LookupBookWordDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$LookupBookWordDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _LookupBookWordDto&&(identical(other.text, text) || other.text == text)&&const DeepCollectionEquality().equals(other.forms, _forms));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,text,const DeepCollectionEquality().hash(_forms));
}

@override
String toString() {
    return 'LookupBookWordDto(text: $text, forms: $forms)';
}


}

/// @nodoc
abstract mixin class _$LookupBookWordDtoCopyWith<$Res> implements $LookupBookWordDtoCopyWith<$Res> {
  factory _$LookupBookWordDtoCopyWith(_LookupBookWordDto value, $Res Function(_LookupBookWordDto) _then) = __$LookupBookWordDtoCopyWithImpl;
@override @useResult
$Res call({
 String text, List<String> forms
});




}
/// @nodoc
class __$LookupBookWordDtoCopyWithImpl<$Res>
    implements _$LookupBookWordDtoCopyWith<$Res> {
  __$LookupBookWordDtoCopyWithImpl(this._self, this._then);

  final _LookupBookWordDto _self;
  final $Res Function(_LookupBookWordDto) _then;

/// Create a copy of LookupBookWordDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? text = null,Object? forms = null,}) {
  return _then(_LookupBookWordDto(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,forms: null == forms ? _self._forms : forms // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}


}

// dart format on
