// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_lookup_highlight_extent_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$ReaderLookupHighlightExtentDto {

 String get cfi; int get wordsBefore; int get wordsAfter; bool get isCompound;
/// Create a copy of ReaderLookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderLookupHighlightExtentDtoCopyWith<ReaderLookupHighlightExtentDto> get copyWith => _$ReaderLookupHighlightExtentDtoCopyWithImpl<ReaderLookupHighlightExtentDto>(this as ReaderLookupHighlightExtentDto, _$identity);

  /// Serializes this ReaderLookupHighlightExtentDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderLookupHighlightExtentDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderLookupHighlightExtentDto&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi)&&(identical(other.wordsBefore, _this.wordsBefore) || other.wordsBefore == _this.wordsBefore)&&(identical(other.wordsAfter, _this.wordsAfter) || other.wordsAfter == _this.wordsAfter)&&(identical(other.isCompound, _this.isCompound) || other.isCompound == _this.isCompound));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderLookupHighlightExtentDto;
  return Object.hash(runtimeType,_this.cfi,_this.wordsBefore,_this.wordsAfter,_this.isCompound);
}

@override
String toString() {
  final _this = this as ReaderLookupHighlightExtentDto;
  return 'ReaderLookupHighlightExtentDto(cfi: ${_this.cfi}, wordsBefore: ${_this.wordsBefore}, wordsAfter: ${_this.wordsAfter}, isCompound: ${_this.isCompound})';
}


}

/// @nodoc
abstract mixin class $ReaderLookupHighlightExtentDtoCopyWith<$Res>  {
  factory $ReaderLookupHighlightExtentDtoCopyWith(ReaderLookupHighlightExtentDto value, $Res Function(ReaderLookupHighlightExtentDto) _then) = _$ReaderLookupHighlightExtentDtoCopyWithImpl;
@useResult
$Res call({
 String cfi, int wordsBefore, int wordsAfter, bool isCompound
});




}
/// @nodoc
class _$ReaderLookupHighlightExtentDtoCopyWithImpl<$Res>
    implements $ReaderLookupHighlightExtentDtoCopyWith<$Res> {
  _$ReaderLookupHighlightExtentDtoCopyWithImpl(this._self, this._then);

  final ReaderLookupHighlightExtentDto _self;
  final $Res Function(ReaderLookupHighlightExtentDto) _then;

/// Create a copy of ReaderLookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? cfi = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? isCompound = null,}) {
  return _then(ReaderLookupHighlightExtentDto(
cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self.wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as int,wordsAfter: null == wordsAfter ? _self.wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as int,isCompound: null == isCompound ? _self.isCompound : isCompound // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ReaderLookupHighlightExtentDto].
extension ReaderLookupHighlightExtentDtoPatterns on ReaderLookupHighlightExtentDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderLookupHighlightExtentDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderLookupHighlightExtentDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderLookupHighlightExtentDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderLookupHighlightExtentDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderLookupHighlightExtentDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderLookupHighlightExtentDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String cfi,  int wordsBefore,  int wordsAfter,  bool isCompound)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderLookupHighlightExtentDto() when $default != null:
return $default(_that.cfi,_that.wordsBefore,_that.wordsAfter,_that.isCompound);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String cfi,  int wordsBefore,  int wordsAfter,  bool isCompound)  $default,) {final _that = this;
switch (_that) {
case _ReaderLookupHighlightExtentDto():
return $default(_that.cfi,_that.wordsBefore,_that.wordsAfter,_that.isCompound);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String cfi,  int wordsBefore,  int wordsAfter,  bool isCompound)?  $default,) {final _that = this;
switch (_that) {
case _ReaderLookupHighlightExtentDto() when $default != null:
return $default(_that.cfi,_that.wordsBefore,_that.wordsAfter,_that.isCompound);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _ReaderLookupHighlightExtentDto implements ReaderLookupHighlightExtentDto {
  const _ReaderLookupHighlightExtentDto({required this.cfi, required this.wordsBefore, required this.wordsAfter, required this.isCompound});
  

@override final  String cfi;
@override final  int wordsBefore;
@override final  int wordsAfter;
@override final  bool isCompound;

/// Create a copy of ReaderLookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderLookupHighlightExtentDtoCopyWith<_ReaderLookupHighlightExtentDto> get copyWith => __$ReaderLookupHighlightExtentDtoCopyWithImpl<_ReaderLookupHighlightExtentDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderLookupHighlightExtentDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderLookupHighlightExtentDto&&(identical(other.cfi, cfi) || other.cfi == cfi)&&(identical(other.wordsBefore, wordsBefore) || other.wordsBefore == wordsBefore)&&(identical(other.wordsAfter, wordsAfter) || other.wordsAfter == wordsAfter)&&(identical(other.isCompound, isCompound) || other.isCompound == isCompound));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,cfi,wordsBefore,wordsAfter,isCompound);
}

@override
String toString() {
    return 'ReaderLookupHighlightExtentDto(cfi: $cfi, wordsBefore: $wordsBefore, wordsAfter: $wordsAfter, isCompound: $isCompound)';
}


}

/// @nodoc
abstract mixin class _$ReaderLookupHighlightExtentDtoCopyWith<$Res> implements $ReaderLookupHighlightExtentDtoCopyWith<$Res> {
  factory _$ReaderLookupHighlightExtentDtoCopyWith(_ReaderLookupHighlightExtentDto value, $Res Function(_ReaderLookupHighlightExtentDto) _then) = __$ReaderLookupHighlightExtentDtoCopyWithImpl;
@override @useResult
$Res call({
 String cfi, int wordsBefore, int wordsAfter, bool isCompound
});




}
/// @nodoc
class __$ReaderLookupHighlightExtentDtoCopyWithImpl<$Res>
    implements _$ReaderLookupHighlightExtentDtoCopyWith<$Res> {
  __$ReaderLookupHighlightExtentDtoCopyWithImpl(this._self, this._then);

  final _ReaderLookupHighlightExtentDto _self;
  final $Res Function(_ReaderLookupHighlightExtentDto) _then;

/// Create a copy of ReaderLookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? cfi = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? isCompound = null,}) {
  return _then(_ReaderLookupHighlightExtentDto(
cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self.wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as int,wordsAfter: null == wordsAfter ? _self.wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as int,isCompound: null == isCompound ? _self.isCompound : isCompound // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
