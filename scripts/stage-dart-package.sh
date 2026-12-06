#!/usr/bin/env bash
# Usage: stage-dart-package.sh <out-dir> <semver>
#
# Run from the repository root, after `npm run build`. Lays out the Dart
# package novel_glide_renderer in <out-dir>:
#   pubspec.yaml  dart/pubspec.yaml, its version line set to <semver>
#   README.md     dart/README.md
#   lib/, ios/    the files git tracks under dart/lib and dart/ios
#   LICENSE       the repository's licence
#   renderer/     the contents of dist/, which the pubspec declares as assets
#   corpora/      the contents of test/fixtures/, never declared as assets
# The package's tests stay out: they read ../test/fixtures, which the package
# does not hold. The release publishes the layout as the dart-v<semver> tag
# (publish-dart-tag.sh). Needs no Flutter.
#
# Flutter does not descend into a directory entry, so the pubspec lists every
# directory under renderer/. A directory there that the list leaves out would
# be missing from every app, and a listed one that does not exist fails every
# app's build: either way nothing is staged.
#
# Exit status: 0 done; 1 the asset list and the directories under renderer/
# differ; 2 bad arguments, a missing input or a non-empty <out-dir>.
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

mkdir -p "$out/renderer" "$out/corpora"
cp -R "$dist"/. "$out/renderer/"
cp -R "$corpora"/. "$out/corpora/"
cp "$licence" "$out/LICENSE"
cp "$package/README.md" "$out/README.md"
sed -E "s/^version: .*/version: ${version}/" "$package/pubspec.yaml" > "$out/pubspec.yaml"

# Only what git tracks: no build output, no Swift Package Manager cache.
git ls-files -z -- "$package/lib" "$package/ios" | while IFS= read -r -d '' file; do
  target=$out/${file#"$package"/}
  mkdir -p "$(dirname "$target")"
  cp "$file" "$target"
done
