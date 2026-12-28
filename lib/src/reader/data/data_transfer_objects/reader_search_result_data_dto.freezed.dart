// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_search_result_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderSearchResultDataDto {

@JsonKey(name: 'cfi') String get destination; String get excerpt;
/// Create a copy of ReaderSearchResultDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderSearchResultDataDtoCopyWith<ReaderSearchResultDataDto> get copyWith => _$ReaderSearchResultDataDtoCopyWithImpl<ReaderSearchResultDataDto>(this as ReaderSearchResultDataDto, _$identity);

  /// Serializes this ReaderSearchResultDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderSearchResultDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderSearchResultDataDto&&(identical(other.destination, _this.destination) || other.destination == _this.destination)&&(identical(other.excerpt, _this.excerpt) || other.excerpt == _this.excerpt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderSearchResultDataDto;
  return Object.hash(runtimeType,_this.destination,_this.excerpt);
}

@override
String toString() {
  final _this = this as ReaderSearchResultDataDto;
  return 'ReaderSearchResultDataDto(destination: ${_this.destination}, excerpt: ${_this.excerpt})';
}


}

/// @nodoc
abstract mixin class $ReaderSearchResultDataDtoCopyWith<$Res>  {
  factory $ReaderSearchResultDataDtoCopyWith(ReaderSearchResultDataDto value, $Res Function(ReaderSearchResultDataDto) _then) = _$ReaderSearchResultDataDtoCopyWithImpl;
@useResult
$Res call({
@JsonKey(name: 'cfi') String destination, String excerpt
});




}
/// @nodoc
class _$ReaderSearchResultDataDtoCopyWithImpl<$Res>
    implements $ReaderSearchResultDataDtoCopyWith<$Res> {
  _$ReaderSearchResultDataDtoCopyWithImpl(this._self, this._then);

  final ReaderSearchResultDataDto _self;
  final $Res Function(ReaderSearchResultDataDto) _then;

/// Create a copy of ReaderSearchResultDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? destination = null,Object? excerpt = null,}) {
  return _then(ReaderSearchResultDataDto(
destination: null == destination ? _self.destination : destination // ignore: cast_nullable_to_non_nullable
as String,excerpt: null == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderSearchResultDataDto].
extension ReaderSearchResultDataDtoPatterns on ReaderSearchResultDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderSearchResultDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderSearchResultDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderSearchResultDataDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderSearchResultDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderSearchResultDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderSearchResultDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@JsonKey(name: 'cfi')  String destination,  String excerpt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderSearchResultDataDto() when $default != null:
return $default(_that.destination,_that.excerpt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@JsonKey(name: 'cfi')  String destination,  String excerpt)  $default,) {final _that = this;
switch (_that) {
case _ReaderSearchResultDataDto():
return $default(_that.destination,_that.excerpt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@JsonKey(name: 'cfi')  String destination,  String excerpt)?  $default,) {final _that = this;
switch (_that) {
case _ReaderSearchResultDataDto() when $default != null:
return $default(_that.destination,_that.excerpt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReaderSearchResultDataDto extends ReaderSearchResultDataDto {
  const _ReaderSearchResultDataDto({@JsonKey(name: 'cfi') required this.destination, required this.excerpt}): super._();
  factory _ReaderSearchResultDataDto.fromJson(Map<String, dynamic> json) => _$ReaderSearchResultDataDtoFromJson(json);

@override@JsonKey(name: 'cfi') final  String destination;
@override final  String excerpt;

/// Create a copy of ReaderSearchResultDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderSearchResultDataDtoCopyWith<_ReaderSearchResultDataDto> get copyWith => __$ReaderSearchResultDataDtoCopyWithImpl<_ReaderSearchResultDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderSearchResultDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderSearchResultDataDto&&(identical(other.destination, destination) || other.destination == destination)&&(identical(other.excerpt, excerpt) || other.excerpt == excerpt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,destination,excerpt);
}

@override
String toString() {
    return 'ReaderSearchResultDataDto(destination: $destination, excerpt: $excerpt)';
}


}

/// @nodoc
abstract mixin class _$ReaderSearchResultDataDtoCopyWith<$Res> implements $ReaderSearchResultDataDtoCopyWith<$Res> {
  factory _$ReaderSearchResultDataDtoCopyWith(_ReaderSearchResultDataDto value, $Res Function(_ReaderSearchResultDataDto) _then) = __$ReaderSearchResultDataDtoCopyWithImpl;
@override @useResult
$Res call({
@JsonKey(name: 'cfi') String destination, String excerpt
});




}
/// @nodoc
class __$ReaderSearchResultDataDtoCopyWithImpl<$Res>
    implements _$ReaderSearchResultDataDtoCopyWith<$Res> {
  __$ReaderSearchResultDataDtoCopyWithImpl(this._self, this._then);

  final _ReaderSearchResultDataDto _self;
  final $Res Function(_ReaderSearchResultDataDto) _then;

/// Create a copy of ReaderSearchResultDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? destination = null,Object? excerpt = null,}) {
  return _then(_ReaderSearchResultDataDto(
destination: null == destination ? _self.destination : destination // ignore: cast_nullable_to_non_nullable
as String,excerpt: null == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
