// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_page_turns_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudPageTurnsDto {

 String get startCfi; String get endCfi; int get length; List<ReadAloudPageTurnDto> get turns;
/// Create a copy of ReadAloudPageTurnsDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudPageTurnsDtoCopyWith<ReadAloudPageTurnsDto> get copyWith => _$ReadAloudPageTurnsDtoCopyWithImpl<ReadAloudPageTurnsDto>(this as ReadAloudPageTurnsDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudPageTurnsDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudPageTurnsDto&&(identical(other.startCfi, _this.startCfi) || other.startCfi == _this.startCfi)&&(identical(other.endCfi, _this.endCfi) || other.endCfi == _this.endCfi)&&(identical(other.length, _this.length) || other.length == _this.length)&&const DeepCollectionEquality().equals(other.turns, _this.turns));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudPageTurnsDto;
  return Object.hash(runtimeType,_this.startCfi,_this.endCfi,_this.length,const DeepCollectionEquality().hash(_this.turns));
}

@override
String toString() {
  final _this = this as ReadAloudPageTurnsDto;
  return 'ReadAloudPageTurnsDto(startCfi: ${_this.startCfi}, endCfi: ${_this.endCfi}, length: ${_this.length}, turns: ${_this.turns})';
}


}

/// @nodoc
abstract mixin class $ReadAloudPageTurnsDtoCopyWith<$Res>  {
  factory $ReadAloudPageTurnsDtoCopyWith(ReadAloudPageTurnsDto value, $Res Function(ReadAloudPageTurnsDto) _then) = _$ReadAloudPageTurnsDtoCopyWithImpl;
@useResult
$Res call({
 String startCfi, String endCfi, int length, List<ReadAloudPageTurnDto> turns
});




}
/// @nodoc
class _$ReadAloudPageTurnsDtoCopyWithImpl<$Res>
    implements $ReadAloudPageTurnsDtoCopyWith<$Res> {
  _$ReadAloudPageTurnsDtoCopyWithImpl(this._self, this._then);

  final ReadAloudPageTurnsDto _self;
  final $Res Function(ReadAloudPageTurnsDto) _then;

/// Create a copy of ReadAloudPageTurnsDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? startCfi = null,Object? endCfi = null,Object? length = null,Object? turns = null,}) {
  return _then(ReadAloudPageTurnsDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,length: null == length ? _self.length : length // ignore: cast_nullable_to_non_nullable
as int,turns: null == turns ? _self.turns : turns // ignore: cast_nullable_to_non_nullable
as List<ReadAloudPageTurnDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudPageTurnsDto].
extension ReadAloudPageTurnsDtoPatterns on ReadAloudPageTurnsDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudPageTurnsDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudPageTurnsDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudPageTurnsDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudPageTurnsDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudPageTurnsDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudPageTurnsDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String startCfi,  String endCfi,  int length,  List<ReadAloudPageTurnDto> turns)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudPageTurnsDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.length,_that.turns);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String startCfi,  String endCfi,  int length,  List<ReadAloudPageTurnDto> turns)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudPageTurnsDto():
return $default(_that.startCfi,_that.endCfi,_that.length,_that.turns);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String startCfi,  String endCfi,  int length,  List<ReadAloudPageTurnDto> turns)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudPageTurnsDto() when $default != null:
return $default(_that.startCfi,_that.endCfi,_that.length,_that.turns);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudPageTurnsDto extends ReadAloudPageTurnsDto {
  const _ReadAloudPageTurnsDto({required this.startCfi, required this.endCfi, required this.length, required  List<ReadAloudPageTurnDto> turns}): _turns = turns,super._();
  factory _ReadAloudPageTurnsDto.fromJson(Map<String, dynamic> json) => _$ReadAloudPageTurnsDtoFromJson(json);

@override final  String startCfi;
@override final  String endCfi;
@override final  int length;
 final  List<ReadAloudPageTurnDto> _turns;
@override List<ReadAloudPageTurnDto> get turns {
  if (_turns is EqualUnmodifiableListView) return _turns;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_turns);
}


/// Create a copy of ReadAloudPageTurnsDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudPageTurnsDtoCopyWith<_ReadAloudPageTurnsDto> get copyWith => __$ReadAloudPageTurnsDtoCopyWithImpl<_ReadAloudPageTurnsDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudPageTurnsDto&&(identical(other.startCfi, startCfi) || other.startCfi == startCfi)&&(identical(other.endCfi, endCfi) || other.endCfi == endCfi)&&(identical(other.length, length) || other.length == length)&&const DeepCollectionEquality().equals(other.turns, _turns));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,startCfi,endCfi,length,const DeepCollectionEquality().hash(_turns));
}

@override
String toString() {
    return 'ReadAloudPageTurnsDto(startCfi: $startCfi, endCfi: $endCfi, length: $length, turns: $turns)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudPageTurnsDtoCopyWith<$Res> implements $ReadAloudPageTurnsDtoCopyWith<$Res> {
  factory _$ReadAloudPageTurnsDtoCopyWith(_ReadAloudPageTurnsDto value, $Res Function(_ReadAloudPageTurnsDto) _then) = __$ReadAloudPageTurnsDtoCopyWithImpl;
@override @useResult
$Res call({
 String startCfi, String endCfi, int length, List<ReadAloudPageTurnDto> turns
});




}
/// @nodoc
class __$ReadAloudPageTurnsDtoCopyWithImpl<$Res>
    implements _$ReadAloudPageTurnsDtoCopyWith<$Res> {
  __$ReadAloudPageTurnsDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudPageTurnsDto _self;
  final $Res Function(_ReadAloudPageTurnsDto) _then;

/// Create a copy of ReadAloudPageTurnsDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? startCfi = null,Object? endCfi = null,Object? length = null,Object? turns = null,}) {
  return _then(_ReadAloudPageTurnsDto(
startCfi: null == startCfi ? _self.startCfi : startCfi // ignore: cast_nullable_to_non_nullable
as String,endCfi: null == endCfi ? _self.endCfi : endCfi // ignore: cast_nullable_to_non_nullable
as String,length: null == length ? _self.length : length // ignore: cast_nullable_to_non_nullable
as int,turns: null == turns ? _self._turns : turns // ignore: cast_nullable_to_non_nullable
as List<ReadAloudPageTurnDto>,
  ));
}


}

// dart format on
