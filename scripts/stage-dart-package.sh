#!/usr/bin/env bash
# Usage: stage-dart-package.sh <out-dir> <semver>
#
# Run from the repository root, after `npm run build` and, in dart/,
# `dart run build_runner build`. Lays out the Dart package
# novel_glide_renderer in <out-dir>:
#   pubspec.yaml  dart/pubspec.yaml, its version line set to <semver>
#   README.md     dart/README.md
#   lib/, android/, ios/
#                 the files git tracks under those of dart/, and the generated
#                 *.freezed.dart and *.g.dart files they name in a `part` line
#   LICENSE       the repository's licence
#   renderer/     the contents of dist/, which the pubspec declares as assets
#   corpora/      the contents of test/fixtures/, never declared as assets
# The package's tests stay out: they read ../test/fixtures, which the package
# does not hold. The release publishes the layout as the dart-v<semver> tag
# (publish-dart-tag.sh). Needs no Flutter itself.
#
# Git does not track the generated files, but the package must hold them: pub
# does not run build_runner for a git dependency. When one that a `part` line
# names is missing, nothing is staged; one that no file names any more (left
# from an older build) is not copied.
#
# Flutter does not descend into a directory entry, so the pubspec lists every
# directory under renderer/. A directory there that the list leaves out would
# be missing from every app, and a listed one that does not exist fails every
# app's build: either way nothing is staged.
#
# Exit status: 0 done; 1 the asset list and the directories under renderer/
# differ, or a generated file is missing; 2 bad arguments, a missing input or
# a non-empty <out-dir>.
set -euo pipefail

if [ "$#" -ne 2 ]; then
  echo "usage: $0 <out-dir> <semver>" >&2
  exit 2
fi
out=$1
version=$2
package=dart
dist=dist
corpora=test/fixtures
licence=LICENSE

if ! [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "error: '$version' is not a semver" >&2
  exit 2
fi
for input in "$package/pubspec.yaml" "$package/README.md" "$licence"; do
  [ -f "$input" ] || { echo "error: '$input' not found" >&2; exit 2; }
done
for input in "$dist" "$corpora"; do
  [ -d "$input" ] || { echo "error: '$input' not found" >&2; exit 2; }
done
if ! grep -q '^version: ' "$package/pubspec.yaml"; then
  echo "error: $package/pubspec.yaml has no version line" >&2
  exit 2
fi
if [ -e "$out" ] && { [ ! -d "$out" ] || [ -n "$(ls -A "$out")" ]; }; then
  echo "error: out dir '$out' exists and is not an empty directory" >&2
  exit 2
fi

declared=$(sed -nE 's/^[[:space:]]+- (renderer\/.*)$/\1/p' "$package/pubspec.yaml" | LC_ALL=C sort)
present=$(cd "$dist" && find . -type d | sed -E 's#^\.#renderer#; s#/?$#/#' | LC_ALL=C sort)
if [ "$declared" != "$present" ]; then
  echo "error: the assets in $package/pubspec.yaml and the directories under renderer/ differ" \
    "(< pubspec, > $dist):" >&2
  diff <(echo "$declared") <(echo "$present") | grep '^[<>]' >&2 || true
  exit 1
fi

# Only what git tracks: no Gradle output, no Swift Package Manager cache.
files=()
while IFS= read -r -d '' file; do
  files+=("$file")
done < <(git ls-files -z -- "$package/lib" "$package/android" "$package/ios")

# The generated files, found through the `part` lines of the tracked ones.
missing=0
for file in "${files[@]}"; do
  [[ $file == *.dart ]] || continue
  while IFS= read -r part; do
    generated=$(dirname "$file")/$part
    if [ -f "$generated" ]; then
      files+=("$generated")
    else
      echo "error: '$generated' not found; run build_runner in $package/ first" >&2
      missing=1
    fi
  done < <(sed -nE "s/^part '([^']+\.(freezed|g)\.dart)';.*/\1/p" "$file")
done
[ "$missing" -eq 0 ] || exit 1

mkdir -p "$out/renderer" "$out/corpora"
cp -R "$dist"/. "$out/renderer/"
cp -R "$corpora"/. "$out/corpora/"
cp "$licence" "$out/LICENSE"
cp "$package/README.md" "$out/README.md"
sed -E "s/^version: .*/version: ${version}/" "$package/pubspec.yaml" > "$out/pubspec.yaml"

for file in "${files[@]}"; do
  target=$out/${file#"$package"/}
  mkdir -p "$(dirname "$target")"
  cp "$file" "$target"
done
