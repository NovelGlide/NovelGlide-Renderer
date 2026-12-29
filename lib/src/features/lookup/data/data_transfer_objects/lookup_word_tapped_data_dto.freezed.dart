// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'lookup_word_tapped_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$LookupWordTappedDataDto {

 String get surface;@BridgeEpubCfiConverter() EpubCfiEntity get cfi;/// Null when the message names no language this app knows: a renderer
/// built against a different language set.
@LookupWordLanguageConverter() LookupWordLanguageEnum? get lang; LookupRectDto get rect; List<String> get readingPerChar; String get reading; List<RubyRunDto> get runs; String get compound; List<String> get wordsBefore; List<String> get wordsAfter; LookupWordSentenceDto? get sentence; List<String> get standardForms; List<String> get interchangeForms;
/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$LookupWordTappedDataDtoCopyWith<LookupWordTappedDataDto> get copyWith => _$LookupWordTappedDataDtoCopyWithImpl<LookupWordTappedDataDto>(this as LookupWordTappedDataDto, _$identity);

  /// Serializes this LookupWordTappedDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as LookupWordTappedDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is LookupWordTappedDataDto&&(identical(other.surface, _this.surface) || other.surface == _this.surface)&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi)&&(identical(other.lang, _this.lang) || other.lang == _this.lang)&&(identical(other.rect, _this.rect) || other.rect == _this.rect)&&const DeepCollectionEquality().equals(other.readingPerChar, _this.readingPerChar)&&(identical(other.reading, _this.reading) || other.reading == _this.reading)&&const DeepCollectionEquality().equals(other.runs, _this.runs)&&(identical(other.compound, _this.compound) || other.compound == _this.compound)&&const DeepCollectionEquality().equals(other.wordsBefore, _this.wordsBefore)&&const DeepCollectionEquality().equals(other.wordsAfter, _this.wordsAfter)&&(identical(other.sentence, _this.sentence) || other.sentence == _this.sentence)&&const DeepCollectionEquality().equals(other.standardForms, _this.standardForms)&&const DeepCollectionEquality().equals(other.interchangeForms, _this.interchangeForms));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as LookupWordTappedDataDto;
  return Object.hash(runtimeType,_this.surface,_this.cfi,_this.lang,_this.rect,const DeepCollectionEquality().hash(_this.readingPerChar),_this.reading,const DeepCollectionEquality().hash(_this.runs),_this.compound,const DeepCollectionEquality().hash(_this.wordsBefore),const DeepCollectionEquality().hash(_this.wordsAfter),_this.sentence,const DeepCollectionEquality().hash(_this.standardForms),const DeepCollectionEquality().hash(_this.interchangeForms));
}

@override
String toString() {
  final _this = this as LookupWordTappedDataDto;
  return 'LookupWordTappedDataDto(surface: ${_this.surface}, cfi: ${_this.cfi}, lang: ${_this.lang}, rect: ${_this.rect}, readingPerChar: ${_this.readingPerChar}, reading: ${_this.reading}, runs: ${_this.runs}, compound: ${_this.compound}, wordsBefore: ${_this.wordsBefore}, wordsAfter: ${_this.wordsAfter}, sentence: ${_this.sentence}, standardForms: ${_this.standardForms}, interchangeForms: ${_this.interchangeForms})';
}


}

/// @nodoc
abstract mixin class $LookupWordTappedDataDtoCopyWith<$Res>  {
  factory $LookupWordTappedDataDtoCopyWith(LookupWordTappedDataDto value, $Res Function(LookupWordTappedDataDto) _then) = _$LookupWordTappedDataDtoCopyWithImpl;
@useResult
$Res call({
 String surface,@BridgeEpubCfiConverter() EpubCfiEntity cfi,@LookupWordLanguageConverter() LookupWordLanguageEnum? lang, LookupRectDto rect, List<String> readingPerChar, String reading, List<RubyRunDto> runs, String compound, List<String> wordsBefore, List<String> wordsAfter, LookupWordSentenceDto? sentence, List<String> standardForms, List<String> interchangeForms
});


$LookupRectDtoCopyWith<$Res> get rect;$LookupWordSentenceDtoCopyWith<$Res>? get sentence;

}
/// @nodoc
class _$LookupWordTappedDataDtoCopyWithImpl<$Res>
    implements $LookupWordTappedDataDtoCopyWith<$Res> {
  _$LookupWordTappedDataDtoCopyWithImpl(this._self, this._then);

  final LookupWordTappedDataDto _self;
  final $Res Function(LookupWordTappedDataDto) _then;

/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? surface = null,Object? cfi = null,Object? lang = freezed,Object? rect = null,Object? readingPerChar = null,Object? reading = null,Object? runs = null,Object? compound = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? sentence = freezed,Object? standardForms = null,Object? interchangeForms = null,}) {
  return _then(LookupWordTappedDataDto(
surface: null == surface ? _self.surface : surface // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity,lang: freezed == lang ? _self.lang : lang // ignore: cast_nullable_to_non_nullable
as LookupWordLanguageEnum?,rect: null == rect ? _self.rect : rect // ignore: cast_nullable_to_non_nullable
as LookupRectDto,readingPerChar: null == readingPerChar ? _self.readingPerChar : readingPerChar // ignore: cast_nullable_to_non_nullable
as List<String>,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,runs: null == runs ? _self.runs : runs // ignore: cast_nullable_to_non_nullable
as List<RubyRunDto>,compound: null == compound ? _self.compound : compound // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self.wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as List<String>,wordsAfter: null == wordsAfter ? _self.wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as List<String>,sentence: freezed == sentence ? _self.sentence : sentence // ignore: cast_nullable_to_non_nullable
as LookupWordSentenceDto?,standardForms: null == standardForms ? _self.standardForms : standardForms // ignore: cast_nullable_to_non_nullable
as List<String>,interchangeForms: null == interchangeForms ? _self.interchangeForms : interchangeForms // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}
/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$LookupRectDtoCopyWith<$Res> get rect {
  
  return $LookupRectDtoCopyWith<$Res>(_self.rect, (value) {
    return _then(_self.copyWith(rect: value));
  });
}/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$LookupWordSentenceDtoCopyWith<$Res>? get sentence {
    if (_self.sentence == null) {
    return null;
  }

  return $LookupWordSentenceDtoCopyWith<$Res>(_self.sentence!, (value) {
    return _then(_self.copyWith(sentence: value));
  });
}
}


/// Adds pattern-matching-related methods to [LookupWordTappedDataDto].
extension LookupWordTappedDataDtoPatterns on LookupWordTappedDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _LookupWordTappedDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _LookupWordTappedDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _LookupWordTappedDataDto value)  $default,){
final _that = this;
switch (_that) {
case _LookupWordTappedDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _LookupWordTappedDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _LookupWordTappedDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String surface, @BridgeEpubCfiConverter()  EpubCfiEntity cfi, @LookupWordLanguageConverter()  LookupWordLanguageEnum? lang,  LookupRectDto rect,  List<String> readingPerChar,  String reading,  List<RubyRunDto> runs,  String compound,  List<String> wordsBefore,  List<String> wordsAfter,  LookupWordSentenceDto? sentence,  List<String> standardForms,  List<String> interchangeForms)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _LookupWordTappedDataDto() when $default != null:
return $default(_that.surface,_that.cfi,_that.lang,_that.rect,_that.readingPerChar,_that.reading,_that.runs,_that.compound,_that.wordsBefore,_that.wordsAfter,_that.sentence,_that.standardForms,_that.interchangeForms);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String surface, @BridgeEpubCfiConverter()  EpubCfiEntity cfi, @LookupWordLanguageConverter()  LookupWordLanguageEnum? lang,  LookupRectDto rect,  List<String> readingPerChar,  String reading,  List<RubyRunDto> runs,  String compound,  List<String> wordsBefore,  List<String> wordsAfter,  LookupWordSentenceDto? sentence,  List<String> standardForms,  List<String> interchangeForms)  $default,) {final _that = this;
switch (_that) {
case _LookupWordTappedDataDto():
return $default(_that.surface,_that.cfi,_that.lang,_that.rect,_that.readingPerChar,_that.reading,_that.runs,_that.compound,_that.wordsBefore,_that.wordsAfter,_that.sentence,_that.standardForms,_that.interchangeForms);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String surface, @BridgeEpubCfiConverter()  EpubCfiEntity cfi, @LookupWordLanguageConverter()  LookupWordLanguageEnum? lang,  LookupRectDto rect,  List<String> readingPerChar,  String reading,  List<RubyRunDto> runs,  String compound,  List<String> wordsBefore,  List<String> wordsAfter,  LookupWordSentenceDto? sentence,  List<String> standardForms,  List<String> interchangeForms)?  $default,) {final _that = this;
switch (_that) {
case _LookupWordTappedDataDto() when $default != null:
return $default(_that.surface,_that.cfi,_that.lang,_that.rect,_that.readingPerChar,_that.reading,_that.runs,_that.compound,_that.wordsBefore,_that.wordsAfter,_that.sentence,_that.standardForms,_that.interchangeForms);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _LookupWordTappedDataDto extends LookupWordTappedDataDto {
  const _LookupWordTappedDataDto({required this.surface, @BridgeEpubCfiConverter() required this.cfi, @LookupWordLanguageConverter() required this.lang, required this.rect,  List<String> readingPerChar = const <String>[], this.reading = '',  List<RubyRunDto> runs = const <RubyRunDto>[], this.compound = '',  List<String> wordsBefore = const <String>[],  List<String> wordsAfter = const <String>[], this.sentence,  List<String> standardForms = const <String>[],  List<String> interchangeForms = const <String>[]}): _readingPerChar = readingPerChar,_runs = runs,_wordsBefore = wordsBefore,_wordsAfter = wordsAfter,_standardForms = standardForms,_interchangeForms = interchangeForms,super._();
  factory _LookupWordTappedDataDto.fromJson(Map<String, dynamic> json) => _$LookupWordTappedDataDtoFromJson(json);

@override final  String surface;
@override@BridgeEpubCfiConverter() final  EpubCfiEntity cfi;
/// Null when the message names no language this app knows: a renderer
/// built against a different language set.
@override@LookupWordLanguageConverter() final  LookupWordLanguageEnum? lang;
@override final  LookupRectDto rect;
 final  List<String> _readingPerChar;
@override@JsonKey() List<String> get readingPerChar {
  if (_readingPerChar is EqualUnmodifiableListView) return _readingPerChar;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_readingPerChar);
}

@override@JsonKey() final  String reading;
 final  List<RubyRunDto> _runs;
@override@JsonKey() List<RubyRunDto> get runs {
  if (_runs is EqualUnmodifiableListView) return _runs;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_runs);
}

@override@JsonKey() final  String compound;
 final  List<String> _wordsBefore;
@override@JsonKey() List<String> get wordsBefore {
  if (_wordsBefore is EqualUnmodifiableListView) return _wordsBefore;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_wordsBefore);
}

 final  List<String> _wordsAfter;
@override@JsonKey() List<String> get wordsAfter {
  if (_wordsAfter is EqualUnmodifiableListView) return _wordsAfter;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_wordsAfter);
}

@override final  LookupWordSentenceDto? sentence;
 final  List<String> _standardForms;
@override@JsonKey() List<String> get standardForms {
  if (_standardForms is EqualUnmodifiableListView) return _standardForms;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_standardForms);
}

 final  List<String> _interchangeForms;
@override@JsonKey() List<String> get interchangeForms {
  if (_interchangeForms is EqualUnmodifiableListView) return _interchangeForms;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_interchangeForms);
}


/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$LookupWordTappedDataDtoCopyWith<_LookupWordTappedDataDto> get copyWith => __$LookupWordTappedDataDtoCopyWithImpl<_LookupWordTappedDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$LookupWordTappedDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _LookupWordTappedDataDto&&(identical(other.surface, surface) || other.surface == surface)&&(identical(other.cfi, cfi) || other.cfi == cfi)&&(identical(other.lang, lang) || other.lang == lang)&&(identical(other.rect, rect) || other.rect == rect)&&const DeepCollectionEquality().equals(other.readingPerChar, _readingPerChar)&&(identical(other.reading, reading) || other.reading == reading)&&const DeepCollectionEquality().equals(other.runs, _runs)&&(identical(other.compound, compound) || other.compound == compound)&&const DeepCollectionEquality().equals(other.wordsBefore, _wordsBefore)&&const DeepCollectionEquality().equals(other.wordsAfter, _wordsAfter)&&(identical(other.sentence, sentence) || other.sentence == sentence)&&const DeepCollectionEquality().equals(other.standardForms, _standardForms)&&const DeepCollectionEquality().equals(other.interchangeForms, _interchangeForms));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,surface,cfi,lang,rect,const DeepCollectionEquality().hash(_readingPerChar),reading,const DeepCollectionEquality().hash(_runs),compound,const DeepCollectionEquality().hash(_wordsBefore),const DeepCollectionEquality().hash(_wordsAfter),sentence,const DeepCollectionEquality().hash(_standardForms),const DeepCollectionEquality().hash(_interchangeForms));
}

@override
String toString() {
    return 'LookupWordTappedDataDto(surface: $surface, cfi: $cfi, lang: $lang, rect: $rect, readingPerChar: $readingPerChar, reading: $reading, runs: $runs, compound: $compound, wordsBefore: $wordsBefore, wordsAfter: $wordsAfter, sentence: $sentence, standardForms: $standardForms, interchangeForms: $interchangeForms)';
}


}

/// @nodoc
abstract mixin class _$LookupWordTappedDataDtoCopyWith<$Res> implements $LookupWordTappedDataDtoCopyWith<$Res> {
  factory _$LookupWordTappedDataDtoCopyWith(_LookupWordTappedDataDto value, $Res Function(_LookupWordTappedDataDto) _then) = __$LookupWordTappedDataDtoCopyWithImpl;
@override @useResult
$Res call({
 String surface,@BridgeEpubCfiConverter() EpubCfiEntity cfi,@LookupWordLanguageConverter() LookupWordLanguageEnum? lang, LookupRectDto rect, List<String> readingPerChar, String reading, List<RubyRunDto> runs, String compound, List<String> wordsBefore, List<String> wordsAfter, LookupWordSentenceDto? sentence, List<String> standardForms, List<String> interchangeForms
});


@override $LookupRectDtoCopyWith<$Res> get rect;@override $LookupWordSentenceDtoCopyWith<$Res>? get sentence;

}
/// @nodoc
class __$LookupWordTappedDataDtoCopyWithImpl<$Res>
    implements _$LookupWordTappedDataDtoCopyWith<$Res> {
  __$LookupWordTappedDataDtoCopyWithImpl(this._self, this._then);

  final _LookupWordTappedDataDto _self;
  final $Res Function(_LookupWordTappedDataDto) _then;

/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? surface = null,Object? cfi = null,Object? lang = freezed,Object? rect = null,Object? readingPerChar = null,Object? reading = null,Object? runs = null,Object? compound = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? sentence = freezed,Object? standardForms = null,Object? interchangeForms = null,}) {
  return _then(_LookupWordTappedDataDto(
surface: null == surface ? _self.surface : surface // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as EpubCfiEntity,lang: freezed == lang ? _self.lang : lang // ignore: cast_nullable_to_non_nullable
as LookupWordLanguageEnum?,rect: null == rect ? _self.rect : rect // ignore: cast_nullable_to_non_nullable
as LookupRectDto,readingPerChar: null == readingPerChar ? _self._readingPerChar : readingPerChar // ignore: cast_nullable_to_non_nullable
as List<String>,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,runs: null == runs ? _self._runs : runs // ignore: cast_nullable_to_non_nullable
as List<RubyRunDto>,compound: null == compound ? _self.compound : compound // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self._wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as List<String>,wordsAfter: null == wordsAfter ? _self._wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as List<String>,sentence: freezed == sentence ? _self.sentence : sentence // ignore: cast_nullable_to_non_nullable
as LookupWordSentenceDto?,standardForms: null == standardForms ? _self._standardForms : standardForms // ignore: cast_nullable_to_non_nullable
as List<String>,interchangeForms: null == interchangeForms ? _self._interchangeForms : interchangeForms // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}

/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$LookupRectDtoCopyWith<$Res> get rect {
  
  return $LookupRectDtoCopyWith<$Res>(_self.rect, (value) {
    return _then(_self.copyWith(rect: value));
  });
}/// Create a copy of LookupWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$LookupWordSentenceDtoCopyWith<$Res>? get sentence {
    if (_self.sentence == null) {
    return null;
  }

  return $LookupWordSentenceDtoCopyWith<$Res>(_self.sentence!, (value) {
    return _then(_self.copyWith(sentence: value));
  });
}
}

// dart format on
