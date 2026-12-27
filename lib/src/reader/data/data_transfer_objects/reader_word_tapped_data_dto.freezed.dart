// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'reader_word_tapped_data_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ReaderWordTappedDataDto {

 String get surface;@ReaderEpubCfiConverter() EpubCfi get cfi;/// Null when the message names no language this app knows: a renderer
/// built against a different language set.
@ReaderWordLanguageConverter() ReaderWordLanguage? get lang; ReaderRectDto get rect; List<String> get readingPerChar; String get reading; List<ReaderRubyRunDto> get runs; String get compound; List<String> get wordsBefore; List<String> get wordsAfter; ReaderWordSentenceDto? get sentence;
/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ReaderWordTappedDataDtoCopyWith<ReaderWordTappedDataDto> get copyWith => _$ReaderWordTappedDataDtoCopyWithImpl<ReaderWordTappedDataDto>(this as ReaderWordTappedDataDto, _$identity);

  /// Serializes this ReaderWordTappedDataDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ReaderWordTappedDataDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ReaderWordTappedDataDto&&(identical(other.surface, _this.surface) || other.surface == _this.surface)&&(identical(other.cfi, _this.cfi) || other.cfi == _this.cfi)&&(identical(other.lang, _this.lang) || other.lang == _this.lang)&&(identical(other.rect, _this.rect) || other.rect == _this.rect)&&const DeepCollectionEquality().equals(other.readingPerChar, _this.readingPerChar)&&(identical(other.reading, _this.reading) || other.reading == _this.reading)&&const DeepCollectionEquality().equals(other.runs, _this.runs)&&(identical(other.compound, _this.compound) || other.compound == _this.compound)&&const DeepCollectionEquality().equals(other.wordsBefore, _this.wordsBefore)&&const DeepCollectionEquality().equals(other.wordsAfter, _this.wordsAfter)&&(identical(other.sentence, _this.sentence) || other.sentence == _this.sentence));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ReaderWordTappedDataDto;
  return Object.hash(runtimeType,_this.surface,_this.cfi,_this.lang,_this.rect,const DeepCollectionEquality().hash(_this.readingPerChar),_this.reading,const DeepCollectionEquality().hash(_this.runs),_this.compound,const DeepCollectionEquality().hash(_this.wordsBefore),const DeepCollectionEquality().hash(_this.wordsAfter),_this.sentence);
}

@override
String toString() {
  final _this = this as ReaderWordTappedDataDto;
  return 'ReaderWordTappedDataDto(surface: ${_this.surface}, cfi: ${_this.cfi}, lang: ${_this.lang}, rect: ${_this.rect}, readingPerChar: ${_this.readingPerChar}, reading: ${_this.reading}, runs: ${_this.runs}, compound: ${_this.compound}, wordsBefore: ${_this.wordsBefore}, wordsAfter: ${_this.wordsAfter}, sentence: ${_this.sentence})';
}


}

/// @nodoc
abstract mixin class $ReaderWordTappedDataDtoCopyWith<$Res>  {
  factory $ReaderWordTappedDataDtoCopyWith(ReaderWordTappedDataDto value, $Res Function(ReaderWordTappedDataDto) _then) = _$ReaderWordTappedDataDtoCopyWithImpl;
@useResult
$Res call({
 String surface,@ReaderEpubCfiConverter() EpubCfi cfi,@ReaderWordLanguageConverter() ReaderWordLanguage? lang, ReaderRectDto rect, List<String> readingPerChar, String reading, List<ReaderRubyRunDto> runs, String compound, List<String> wordsBefore, List<String> wordsAfter, ReaderWordSentenceDto? sentence
});


$ReaderRectDtoCopyWith<$Res> get rect;$ReaderWordSentenceDtoCopyWith<$Res>? get sentence;

}
/// @nodoc
class _$ReaderWordTappedDataDtoCopyWithImpl<$Res>
    implements $ReaderWordTappedDataDtoCopyWith<$Res> {
  _$ReaderWordTappedDataDtoCopyWithImpl(this._self, this._then);

  final ReaderWordTappedDataDto _self;
  final $Res Function(ReaderWordTappedDataDto) _then;

/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? surface = null,Object? cfi = null,Object? lang = freezed,Object? rect = null,Object? readingPerChar = null,Object? reading = null,Object? runs = null,Object? compound = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? sentence = freezed,}) {
  return _then(ReaderWordTappedDataDto(
surface: null == surface ? _self.surface : surface // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as EpubCfi,lang: freezed == lang ? _self.lang : lang // ignore: cast_nullable_to_non_nullable
as ReaderWordLanguage?,rect: null == rect ? _self.rect : rect // ignore: cast_nullable_to_non_nullable
as ReaderRectDto,readingPerChar: null == readingPerChar ? _self.readingPerChar : readingPerChar // ignore: cast_nullable_to_non_nullable
as List<String>,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,runs: null == runs ? _self.runs : runs // ignore: cast_nullable_to_non_nullable
as List<ReaderRubyRunDto>,compound: null == compound ? _self.compound : compound // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self.wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as List<String>,wordsAfter: null == wordsAfter ? _self.wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as List<String>,sentence: freezed == sentence ? _self.sentence : sentence // ignore: cast_nullable_to_non_nullable
as ReaderWordSentenceDto?,
  ));
}
/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ReaderRectDtoCopyWith<$Res> get rect {
  
  return $ReaderRectDtoCopyWith<$Res>(_self.rect, (value) {
    return _then(_self.copyWith(rect: value));
  });
}/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ReaderWordSentenceDtoCopyWith<$Res>? get sentence {
    if (_self.sentence == null) {
    return null;
  }

  return $ReaderWordSentenceDtoCopyWith<$Res>(_self.sentence!, (value) {
    return _then(_self.copyWith(sentence: value));
  });
}
}


/// Adds pattern-matching-related methods to [ReaderWordTappedDataDto].
extension ReaderWordTappedDataDtoPatterns on ReaderWordTappedDataDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ReaderWordTappedDataDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ReaderWordTappedDataDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ReaderWordTappedDataDto value)  $default,){
final _that = this;
switch (_that) {
case _ReaderWordTappedDataDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ReaderWordTappedDataDto value)?  $default,){
final _that = this;
switch (_that) {
case _ReaderWordTappedDataDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String surface, @ReaderEpubCfiConverter()  EpubCfi cfi, @ReaderWordLanguageConverter()  ReaderWordLanguage? lang,  ReaderRectDto rect,  List<String> readingPerChar,  String reading,  List<ReaderRubyRunDto> runs,  String compound,  List<String> wordsBefore,  List<String> wordsAfter,  ReaderWordSentenceDto? sentence)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ReaderWordTappedDataDto() when $default != null:
return $default(_that.surface,_that.cfi,_that.lang,_that.rect,_that.readingPerChar,_that.reading,_that.runs,_that.compound,_that.wordsBefore,_that.wordsAfter,_that.sentence);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String surface, @ReaderEpubCfiConverter()  EpubCfi cfi, @ReaderWordLanguageConverter()  ReaderWordLanguage? lang,  ReaderRectDto rect,  List<String> readingPerChar,  String reading,  List<ReaderRubyRunDto> runs,  String compound,  List<String> wordsBefore,  List<String> wordsAfter,  ReaderWordSentenceDto? sentence)  $default,) {final _that = this;
switch (_that) {
case _ReaderWordTappedDataDto():
return $default(_that.surface,_that.cfi,_that.lang,_that.rect,_that.readingPerChar,_that.reading,_that.runs,_that.compound,_that.wordsBefore,_that.wordsAfter,_that.sentence);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String surface, @ReaderEpubCfiConverter()  EpubCfi cfi, @ReaderWordLanguageConverter()  ReaderWordLanguage? lang,  ReaderRectDto rect,  List<String> readingPerChar,  String reading,  List<ReaderRubyRunDto> runs,  String compound,  List<String> wordsBefore,  List<String> wordsAfter,  ReaderWordSentenceDto? sentence)?  $default,) {final _that = this;
switch (_that) {
case _ReaderWordTappedDataDto() when $default != null:
return $default(_that.surface,_that.cfi,_that.lang,_that.rect,_that.readingPerChar,_that.reading,_that.runs,_that.compound,_that.wordsBefore,_that.wordsAfter,_that.sentence);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ReaderWordTappedDataDto extends ReaderWordTappedDataDto {
  const _ReaderWordTappedDataDto({required this.surface, @ReaderEpubCfiConverter() required this.cfi, @ReaderWordLanguageConverter() required this.lang, required this.rect,  List<String> readingPerChar = const <String>[], this.reading = '',  List<ReaderRubyRunDto> runs = const <ReaderRubyRunDto>[], this.compound = '',  List<String> wordsBefore = const <String>[],  List<String> wordsAfter = const <String>[], this.sentence}): _readingPerChar = readingPerChar,_runs = runs,_wordsBefore = wordsBefore,_wordsAfter = wordsAfter,super._();
  factory _ReaderWordTappedDataDto.fromJson(Map<String, dynamic> json) => _$ReaderWordTappedDataDtoFromJson(json);

@override final  String surface;
@override@ReaderEpubCfiConverter() final  EpubCfi cfi;
/// Null when the message names no language this app knows: a renderer
/// built against a different language set.
@override@ReaderWordLanguageConverter() final  ReaderWordLanguage? lang;
@override final  ReaderRectDto rect;
 final  List<String> _readingPerChar;
@override@JsonKey() List<String> get readingPerChar {
  if (_readingPerChar is EqualUnmodifiableListView) return _readingPerChar;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_readingPerChar);
}

@override@JsonKey() final  String reading;
 final  List<ReaderRubyRunDto> _runs;
@override@JsonKey() List<ReaderRubyRunDto> get runs {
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

@override final  ReaderWordSentenceDto? sentence;

/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ReaderWordTappedDataDtoCopyWith<_ReaderWordTappedDataDto> get copyWith => __$ReaderWordTappedDataDtoCopyWithImpl<_ReaderWordTappedDataDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ReaderWordTappedDataDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ReaderWordTappedDataDto&&(identical(other.surface, surface) || other.surface == surface)&&(identical(other.cfi, cfi) || other.cfi == cfi)&&(identical(other.lang, lang) || other.lang == lang)&&(identical(other.rect, rect) || other.rect == rect)&&const DeepCollectionEquality().equals(other.readingPerChar, _readingPerChar)&&(identical(other.reading, reading) || other.reading == reading)&&const DeepCollectionEquality().equals(other.runs, _runs)&&(identical(other.compound, compound) || other.compound == compound)&&const DeepCollectionEquality().equals(other.wordsBefore, _wordsBefore)&&const DeepCollectionEquality().equals(other.wordsAfter, _wordsAfter)&&(identical(other.sentence, sentence) || other.sentence == sentence));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,surface,cfi,lang,rect,const DeepCollectionEquality().hash(_readingPerChar),reading,const DeepCollectionEquality().hash(_runs),compound,const DeepCollectionEquality().hash(_wordsBefore),const DeepCollectionEquality().hash(_wordsAfter),sentence);
}

@override
String toString() {
    return 'ReaderWordTappedDataDto(surface: $surface, cfi: $cfi, lang: $lang, rect: $rect, readingPerChar: $readingPerChar, reading: $reading, runs: $runs, compound: $compound, wordsBefore: $wordsBefore, wordsAfter: $wordsAfter, sentence: $sentence)';
}


}

/// @nodoc
abstract mixin class _$ReaderWordTappedDataDtoCopyWith<$Res> implements $ReaderWordTappedDataDtoCopyWith<$Res> {
  factory _$ReaderWordTappedDataDtoCopyWith(_ReaderWordTappedDataDto value, $Res Function(_ReaderWordTappedDataDto) _then) = __$ReaderWordTappedDataDtoCopyWithImpl;
@override @useResult
$Res call({
 String surface,@ReaderEpubCfiConverter() EpubCfi cfi,@ReaderWordLanguageConverter() ReaderWordLanguage? lang, ReaderRectDto rect, List<String> readingPerChar, String reading, List<ReaderRubyRunDto> runs, String compound, List<String> wordsBefore, List<String> wordsAfter, ReaderWordSentenceDto? sentence
});


@override $ReaderRectDtoCopyWith<$Res> get rect;@override $ReaderWordSentenceDtoCopyWith<$Res>? get sentence;

}
/// @nodoc
class __$ReaderWordTappedDataDtoCopyWithImpl<$Res>
    implements _$ReaderWordTappedDataDtoCopyWith<$Res> {
  __$ReaderWordTappedDataDtoCopyWithImpl(this._self, this._then);

  final _ReaderWordTappedDataDto _self;
  final $Res Function(_ReaderWordTappedDataDto) _then;

/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? surface = null,Object? cfi = null,Object? lang = freezed,Object? rect = null,Object? readingPerChar = null,Object? reading = null,Object? runs = null,Object? compound = null,Object? wordsBefore = null,Object? wordsAfter = null,Object? sentence = freezed,}) {
  return _then(_ReaderWordTappedDataDto(
surface: null == surface ? _self.surface : surface // ignore: cast_nullable_to_non_nullable
as String,cfi: null == cfi ? _self.cfi : cfi // ignore: cast_nullable_to_non_nullable
as EpubCfi,lang: freezed == lang ? _self.lang : lang // ignore: cast_nullable_to_non_nullable
as ReaderWordLanguage?,rect: null == rect ? _self.rect : rect // ignore: cast_nullable_to_non_nullable
as ReaderRectDto,readingPerChar: null == readingPerChar ? _self._readingPerChar : readingPerChar // ignore: cast_nullable_to_non_nullable
as List<String>,reading: null == reading ? _self.reading : reading // ignore: cast_nullable_to_non_nullable
as String,runs: null == runs ? _self._runs : runs // ignore: cast_nullable_to_non_nullable
as List<ReaderRubyRunDto>,compound: null == compound ? _self.compound : compound // ignore: cast_nullable_to_non_nullable
as String,wordsBefore: null == wordsBefore ? _self._wordsBefore : wordsBefore // ignore: cast_nullable_to_non_nullable
as List<String>,wordsAfter: null == wordsAfter ? _self._wordsAfter : wordsAfter // ignore: cast_nullable_to_non_nullable
as List<String>,sentence: freezed == sentence ? _self.sentence : sentence // ignore: cast_nullable_to_non_nullable
as ReaderWordSentenceDto?,
  ));
}

/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ReaderRectDtoCopyWith<$Res> get rect {
  
  return $ReaderRectDtoCopyWith<$Res>(_self.rect, (value) {
    return _then(_self.copyWith(rect: value));
  });
}/// Create a copy of ReaderWordTappedDataDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ReaderWordSentenceDtoCopyWith<$Res>? get sentence {
    if (_self.sentence == null) {
    return null;
  }

  return $ReaderWordSentenceDtoCopyWith<$Res>(_self.sentence!, (value) {
    return _then(_self.copyWith(sentence: value));
  });
}
}

// dart format on
