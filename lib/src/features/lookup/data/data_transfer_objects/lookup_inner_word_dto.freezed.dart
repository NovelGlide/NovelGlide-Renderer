// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'lookup_inner_word_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$LookupInnerWordDto {

 int get start; String get text; List<String> get forms; List<String> get readingPerChar; List<String> get interchangeForms;
/// Create a copy of LookupInnerWordDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$LookupInnerWordDtoCopyWith<LookupInnerWordDto> get copyWith => _$LookupInnerWordDtoCopyWithImpl<LookupInnerWordDto>(this as LookupInnerWordDto, _$identity);

  /// Serializes this LookupInnerWordDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as LookupInnerWordDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is LookupInnerWordDto&&(identical(other.start, _this.start) || other.start == _this.start)&&(identical(other.text, _this.text) || other.text == _this.text)&&const DeepCollectionEquality().equals(other.forms, _this.forms)&&const DeepCollectionEquality().equals(other.readingPerChar, _this.readingPerChar)&&const DeepCollectionEquality().equals(other.interchangeForms, _this.interchangeForms));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as LookupInnerWordDto;
  return Object.hash(runtimeType,_this.start,_this.text,const DeepCollectionEquality().hash(_this.forms),const DeepCollectionEquality().hash(_this.readingPerChar),const DeepCollectionEquality().hash(_this.interchangeForms));
}

@override
String toString() {
  final _this = this as LookupInnerWordDto;
  return 'LookupInnerWordDto(start: ${_this.start}, text: ${_this.text}, forms: ${_this.forms}, readingPerChar: ${_this.readingPerChar}, interchangeForms: ${_this.interchangeForms})';
}


}

/// @nodoc
abstract mixin class $LookupInnerWordDtoCopyWith<$Res>  {
  factory $LookupInnerWordDtoCopyWith(LookupInnerWordDto value, $Res Function(LookupInnerWordDto) _then) = _$LookupInnerWordDtoCopyWithImpl;
@useResult
$Res call({
 int start, String text, List<String> forms, List<String> readingPerChar, List<String> interchangeForms
});




}
/// @nodoc
class _$LookupInnerWordDtoCopyWithImpl<$Res>
    implements $LookupInnerWordDtoCopyWith<$Res> {
  _$LookupInnerWordDtoCopyWithImpl(this._self, this._then);

  final LookupInnerWordDto _self;
  final $Res Function(LookupInnerWordDto) _then;

/// Create a copy of LookupInnerWordDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? start = null,Object? text = null,Object? forms = null,Object? readingPerChar = null,Object? interchangeForms = null,}) {
  return _then(LookupInnerWordDto(
start: null == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as int,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,forms: null == forms ? _self.forms : forms // ignore: cast_nullable_to_non_nullable
as List<String>,readingPerChar: null == readingPerChar ? _self.readingPerChar : readingPerChar // ignore: cast_nullable_to_non_nullable
as List<String>,interchangeForms: null == interchangeForms ? _self.interchangeForms : interchangeForms // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}

}


/// Adds pattern-matching-related methods to [LookupInnerWordDto].
extension LookupInnerWordDtoPatterns on LookupInnerWordDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _LookupInnerWordDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _LookupInnerWordDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _LookupInnerWordDto value)  $default,){
final _that = this;
switch (_that) {
case _LookupInnerWordDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _LookupInnerWordDto value)?  $default,){
final _that = this;
switch (_that) {
case _LookupInnerWordDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int start,  String text,  List<String> forms,  List<String> readingPerChar,  List<String> interchangeForms)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _LookupInnerWordDto() when $default != null:
return $default(_that.start,_that.text,_that.forms,_that.readingPerChar,_that.interchangeForms);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int start,  String text,  List<String> forms,  List<String> readingPerChar,  List<String> interchangeForms)  $default,) {final _that = this;
switch (_that) {
case _LookupInnerWordDto():
return $default(_that.start,_that.text,_that.forms,_that.readingPerChar,_that.interchangeForms);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int start,  String text,  List<String> forms,  List<String> readingPerChar,  List<String> interchangeForms)?  $default,) {final _that = this;
switch (_that) {
case _LookupInnerWordDto() when $default != null:
return $default(_that.start,_that.text,_that.forms,_that.readingPerChar,_that.interchangeForms);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _LookupInnerWordDto extends LookupInnerWordDto {
  const _LookupInnerWordDto({required this.start, required this.text,  List<String> forms = const <String>[],  List<String> readingPerChar = const <String>[],  List<String> interchangeForms = const <String>[]}): _forms = forms,_readingPerChar = readingPerChar,_interchangeForms = interchangeForms,super._();
  factory _LookupInnerWordDto.fromJson(Map<String, dynamic> json) => _$LookupInnerWordDtoFromJson(json);

@override final  int start;
@override final  String text;
 final  List<String> _forms;
@override@JsonKey() List<String> get forms {
  if (_forms is EqualUnmodifiableListView) return _forms;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_forms);
}

 final  List<String> _readingPerChar;
@override@JsonKey() List<String> get readingPerChar {
  if (_readingPerChar is EqualUnmodifiableListView) return _readingPerChar;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_readingPerChar);
}

 final  List<String> _interchangeForms;
@override@JsonKey() List<String> get interchangeForms {
  if (_interchangeForms is EqualUnmodifiableListView) return _interchangeForms;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_interchangeForms);
}


/// Create a copy of LookupInnerWordDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$LookupInnerWordDtoCopyWith<_LookupInnerWordDto> get copyWith => __$LookupInnerWordDtoCopyWithImpl<_LookupInnerWordDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$LookupInnerWordDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _LookupInnerWordDto&&(identical(other.start, start) || other.start == start)&&(identical(other.text, text) || other.text == text)&&const DeepCollectionEquality().equals(other.forms, _forms)&&const DeepCollectionEquality().equals(other.readingPerChar, _readingPerChar)&&const DeepCollectionEquality().equals(other.interchangeForms, _interchangeForms));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,start,text,const DeepCollectionEquality().hash(_forms),const DeepCollectionEquality().hash(_readingPerChar),const DeepCollectionEquality().hash(_interchangeForms));
}

@override
String toString() {
    return 'LookupInnerWordDto(start: $start, text: $text, forms: $forms, readingPerChar: $readingPerChar, interchangeForms: $interchangeForms)';
}


}

/// @nodoc
abstract mixin class _$LookupInnerWordDtoCopyWith<$Res> implements $LookupInnerWordDtoCopyWith<$Res> {
  factory _$LookupInnerWordDtoCopyWith(_LookupInnerWordDto value, $Res Function(_LookupInnerWordDto) _then) = __$LookupInnerWordDtoCopyWithImpl;
@override @useResult
$Res call({
 int start, String text, List<String> forms, List<String> readingPerChar, List<String> interchangeForms
});




}
/// @nodoc
class __$LookupInnerWordDtoCopyWithImpl<$Res>
    implements _$LookupInnerWordDtoCopyWith<$Res> {
  __$LookupInnerWordDtoCopyWithImpl(this._self, this._then);

  final _LookupInnerWordDto _self;
  final $Res Function(_LookupInnerWordDto) _then;

/// Create a copy of LookupInnerWordDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? start = null,Object? text = null,Object? forms = null,Object? readingPerChar = null,Object? interchangeForms = null,}) {
  return _then(_LookupInnerWordDto(
start: null == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as int,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,forms: null == forms ? _self._forms : forms // ignore: cast_nullable_to_non_nullable
as List<String>,readingPerChar: null == readingPerChar ? _self._readingPerChar : readingPerChar // ignore: cast_nullable_to_non_nullable
as List<String>,interchangeForms: null == interchangeForms ? _self._interchangeForms : interchangeForms // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}


}

// dart format on
