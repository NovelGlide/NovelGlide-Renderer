// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'lookup_highlight_extent_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$LookupHighlightExtentDto {

 String get cfi; int get wordsBefore; int get wordsAfter; bool get isCompound;/// Null when the highlight covers the whole tapped word.
 int? get innerWordIndex;
/// Create a copy of LookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$LookupHighlightExtentDtoCopyWith<LookupHighlightExtentDto> get copyWith => _$LookupHighlightExtentDtoCopyWithImpl<LookupHighlightExtentDto>(this as LookupHighlightExtentDto, _$identity);

  /// Serializes this LookupHighlightExtentDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as LookupHighlightExtentDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is LookupHighlightExtentDto&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi)&&(identical(other.wordsBefore, _this.wordsBefore) || other.wordsBefore == _this.wordsBefore)&&(identical(other.wordsAfter, _this.wordsAfter) || other.wordsAfter == _this.wordsAfter)&&(identical(other.isCompound, _this.isCompound) || other.isCompound == _this.isCompound)&&(identical(other.innerWordIndex, _this.innerWordIndex) || other.innerWordIndex == _this.innerWordIndex));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as LookupHighlightExtentDto;
  return Object.hash(runtimeType,_this.cfi,_this.wordsBefore,_this.wordsAfter,_this.isCompound,_this.innerWordIndex);
}

@override
String toString() {
  final _this = this as LookupHighlightExtentDto;
  return 'LookupHighlightExtentDto(cfi: ${_this.cfi}, wordsBefore: ${_this.wordsBefore}, wordsAfter: ${_this.wordsAfter}, isCompound: ${_this.isCompound}, innerWordIndex: ${_this.innerWordIndex})';
}


}

/// @nodoc
abstract mixin class $LookupHighlightExtentDtoCopyWith<$Res>  {
  factory $LookupHighlightExtentDtoCopyWith(LookupHighlightExtentDto value, $Res Function(LookupHighlightExtentDto) _then) = _$LookupHighlightExtentDtoCopyWithImpl;
@useResult
$Res call({
 String cfi, int wordsBefore, int wordsAfter, bool isCompound, int? innerWordIndex
});




}
/// @nodoc
class _$LookupHighlightExtentDtoCopyWithImpl<$Res>
    implements $LookupHighlightExtentDtoCopyWith<$Res> {
  _$LookupHighlightExtentDtoCopyWithImpl(this._self, this._then);

  final LookupHighlightExtentDto _self;
  final $Res Function(LookupHighlightExtentDto) _then;

/// Create a copy of LookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? cfi = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? isCompound = null,Object? innerWordIndex = freezed,}) {
  return _then(LookupHighlightExtentDto(
cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self.wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as int,wordsAfter: null == wordsAfter ? _self.wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as int,isCompound: null == isCompound ? _self.isCompound : isCompound // ignore: cast_nullable_to_non_nullable
as bool,innerWordIndex: freezed == innerWordIndex ? _self.innerWordIndex : innerWordIndex // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}

}


/// Adds pattern-matching-related methods to [LookupHighlightExtentDto].
extension LookupHighlightExtentDtoPatterns on LookupHighlightExtentDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _LookupHighlightExtentDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _LookupHighlightExtentDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _LookupHighlightExtentDto value)  $default,){
final _that = this;
switch (_that) {
case _LookupHighlightExtentDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _LookupHighlightExtentDto value)?  $default,){
final _that = this;
switch (_that) {
case _LookupHighlightExtentDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String cfi,  int wordsBefore,  int wordsAfter,  bool isCompound,  int? innerWordIndex)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _LookupHighlightExtentDto() when $default != null:
return $default(_that.cfi,_that.wordsBefore,_that.wordsAfter,_that.isCompound,_that.innerWordIndex);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String cfi,  int wordsBefore,  int wordsAfter,  bool isCompound,  int? innerWordIndex)  $default,) {final _that = this;
switch (_that) {
case _LookupHighlightExtentDto():
return $default(_that.cfi,_that.wordsBefore,_that.wordsAfter,_that.isCompound,_that.innerWordIndex);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String cfi,  int wordsBefore,  int wordsAfter,  bool isCompound,  int? innerWordIndex)?  $default,) {final _that = this;
switch (_that) {
case _LookupHighlightExtentDto() when $default != null:
return $default(_that.cfi,_that.wordsBefore,_that.wordsAfter,_that.isCompound,_that.innerWordIndex);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable(createFactory: false)

class _LookupHighlightExtentDto implements LookupHighlightExtentDto {
  const _LookupHighlightExtentDto({required this.cfi, required this.wordsBefore, required this.wordsAfter, required this.isCompound, required this.innerWordIndex});
  

@override final  String cfi;
@override final  int wordsBefore;
@override final  int wordsAfter;
@override final  bool isCompound;
/// Null when the highlight covers the whole tapped word.
@override final  int? innerWordIndex;

/// Create a copy of LookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$LookupHighlightExtentDtoCopyWith<_LookupHighlightExtentDto> get copyWith => __$LookupHighlightExtentDtoCopyWithImpl<_LookupHighlightExtentDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$LookupHighlightExtentDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _LookupHighlightExtentDto&&(identical(other.cfi, cfi) || other.cfi == cfi)&&(identical(other.wordsBefore, wordsBefore) || other.wordsBefore == wordsBefore)&&(identical(other.wordsAfter, wordsAfter) || other.wordsAfter == wordsAfter)&&(identical(other.isCompound, isCompound) || other.isCompound == isCompound)&&(identical(other.innerWordIndex, innerWordIndex) || other.innerWordIndex == innerWordIndex));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,cfi,wordsBefore,wordsAfter,isCompound,innerWordIndex);
}

@override
String toString() {
    return 'LookupHighlightExtentDto(cfi: $cfi, wordsBefore: $wordsBefore, wordsAfter: $wordsAfter, isCompound: $isCompound, innerWordIndex: $innerWordIndex)';
}


}

/// @nodoc
abstract mixin class _$LookupHighlightExtentDtoCopyWith<$Res> implements $LookupHighlightExtentDtoCopyWith<$Res> {
  factory _$LookupHighlightExtentDtoCopyWith(_LookupHighlightExtentDto value, $Res Function(_LookupHighlightExtentDto) _then) = __$LookupHighlightExtentDtoCopyWithImpl;
@override @useResult
$Res call({
 String cfi, int wordsBefore, int wordsAfter, bool isCompound, int? innerWordIndex
});




}
/// @nodoc
class __$LookupHighlightExtentDtoCopyWithImpl<$Res>
    implements _$LookupHighlightExtentDtoCopyWith<$Res> {
  __$LookupHighlightExtentDtoCopyWithImpl(this._self, this._then);

  final _LookupHighlightExtentDto _self;
  final $Res Function(_LookupHighlightExtentDto) _then;

/// Create a copy of LookupHighlightExtentDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? cfi = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? isCompound = null,Object? innerWordIndex = freezed,}) {
  return _then(_LookupHighlightExtentDto(
cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self.wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as int,wordsAfter: null == wordsAfter ? _self.wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as int,isCompound: null == isCompound ? _self.isCompound : isCompound // ignore: cast_nullable_to_non_nullable
as bool,innerWordIndex: freezed == innerWordIndex ? _self.innerWordIndex : innerWordIndex // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}


}

// dart format on
