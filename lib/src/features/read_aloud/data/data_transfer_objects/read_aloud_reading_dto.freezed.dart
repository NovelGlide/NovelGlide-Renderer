// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'read_aloud_reading_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReadAloudReadingDto {

 int get start; int get length; String get reading; bool get isFromBook;
/// Create a copy of ReadAloudReadingDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReadAloudReadingDtoCopyWith<ReadAloudReadingDto> get copyWith => _$ReadAloudReadingDtoCopyWithImpl<ReadAloudReadingDto>(this as ReadAloudReadingDto, _$identity);



@override
bool operator ==(Object other) {
  final _this = this as ReadAloudReadingDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReadAloudReadingDto&&(identical(other.start, _this.start) || other.start == _this.start)&&(identical(other.length, _this.length) || other.length == _this.length)&&(identical(other.reading, _this.reading) || other.reading == _this.reading)&&(identical(other.isFromBook, _this.isFromBook) || other.isFromBook == _this.isFromBook));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReadAloudReadingDto;
  return Object.hash(runtimeType,_this.start,_this.length,_this.reading,_this.isFromBook);
}

@override
String toString() {
  final _this = this as ReadAloudReadingDto;
  return 'ReadAloudReadingDto(start: ${_this.start}, length: ${_this.length}, reading: ${_this.reading}, isFromBook: ${_this.isFromBook})';
}


}

/// @nodoc
abstract mixin class $ReadAloudReadingDtoCopyWith<$Res>  {
  factory $ReadAloudReadingDtoCopyWith(ReadAloudReadingDto value, $Res Function(ReadAloudReadingDto) _then) = _$ReadAloudReadingDtoCopyWithImpl;
@useResult
$Res call({
 int start, int length, String reading, bool isFromBook
});




}
/// @nodoc
class _$ReadAloudReadingDtoCopyWithImpl<$Res>
    implements $ReadAloudReadingDtoCopyWith<$Res> {
  _$ReadAloudReadingDtoCopyWithImpl(this._self, this._then);

  final ReadAloudReadingDto _self;
  final $Res Function(ReadAloudReadingDto) _then;

/// Create a copy of ReadAloudReadingDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? start = null,Object? length = null,Object? reading = null,Object? isFromBook = null,}) {
  return _then(ReadAloudReadingDto(
start: null == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as int,length: null == length ? _self.length : length // ignore: cast_nullable_to_non_nullable
as int,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,isFromBook: null == isFromBook ? _self.isFromBook : isFromBook // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReadAloudReadingDto].
extension ReadAloudReadingDtoPatterns on ReadAloudReadingDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReadAloudReadingDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReadAloudReadingDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReadAloudReadingDto value)  $default,){
final _that = this;
switch (_that) {
case _ReadAloudReadingDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReadAloudReadingDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReadAloudReadingDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int start,  int length,  String reading,  bool isFromBook)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReadAloudReadingDto() when $default != null:
return $default(_that.start,_that.length,_that.reading,_that.isFromBook);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int start,  int length,  String reading,  bool isFromBook)  $default,) {final _that = this;
switch (_that) {
case _ReadAloudReadingDto():
return $default(_that.start,_that.length,_that.reading,_that.isFromBook);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int start,  int length,  String reading,  bool isFromBook)?  $default,) {final _that = this;
switch (_that) {
case _ReadAloudReadingDto() when $default != null:
return $default(_that.start,_that.length,_that.reading,_that.isFromBook);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createToJson: false)

class _ReadAloudReadingDto extends ReadAloudReadingDto {
  const _ReadAloudReadingDto({required this.start, required this.length, required this.reading, required this.isFromBook}): super._();
  factory _ReadAloudReadingDto.fromJson(Map<String, dynamic> json) => _$ReadAloudReadingDtoFromJson(json);

@override final  int start;
@override final  int length;
@override final  String reading;
@override final  bool isFromBook;

/// Create a copy of ReadAloudReadingDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReadAloudReadingDtoCopyWith<_ReadAloudReadingDto> get copyWith => __$ReadAloudReadingDtoCopyWithImpl<_ReadAloudReadingDto>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReadAloudReadingDto&&(identical(other.start, start) || other.start == start)&&(identical(other.length, length) || other.length == length)&&(identical(other.reading, reading) || other.reading == reading)&&(identical(other.isFromBook, isFromBook) || other.isFromBook == isFromBook));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,start,length,reading,isFromBook);
}

@override
String toString() {
    return 'ReadAloudReadingDto(start: $start, length: $length, reading: $reading, isFromBook: $isFromBook)';
}


}

/// @nodoc
abstract mixin class _$ReadAloudReadingDtoCopyWith<$Res> implements $ReadAloudReadingDtoCopyWith<$Res> {
  factory _$ReadAloudReadingDtoCopyWith(_ReadAloudReadingDto value, $Res Function(_ReadAloudReadingDto) _then) = __$ReadAloudReadingDtoCopyWithImpl;
@override @useResult
$Res call({
 int start, int length, String reading, bool isFromBook
});




}
/// @nodoc
class __$ReadAloudReadingDtoCopyWithImpl<$Res>
    implements _$ReadAloudReadingDtoCopyWith<$Res> {
  __$ReadAloudReadingDtoCopyWithImpl(this._self, this._then);

  final _ReadAloudReadingDto _self;
  final $Res Function(_ReadAloudReadingDto) _then;

/// Create a copy of ReadAloudReadingDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? start = null,Object? length = null,Object? reading = null,Object? isFromBook = null,}) {
  return _then(_ReadAloudReadingDto(
start: null == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as int,length: null == length ? _self.length : length // ignore: cast_nullable_to_non_nullable
as int,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,isFromBook: null == isFromBook ? _self.isFromBook : isFromBook // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
