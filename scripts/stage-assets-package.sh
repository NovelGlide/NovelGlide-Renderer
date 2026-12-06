#!/usr/bin/env bash
# Usage: stage-assets-package.sh <out-dir> <dist-dir> <corpora-dir> [<semver>]
#
# Lays out a Flutter asset package in <out-dir>:
#   pubspec.yaml  generated; the package is novel_glide_renderer_assets
#   renderer/     the contents of <dist-dir>, declared as assets
#   corpora/      the contents of <corpora-dir>, never declared as assets
#
# <semver> defaults to 0.0.0, for a local `path:` dependency. The Release
# workflow publishes the same layout as the assets-v<semver> tag
# (publish-assets-tag.sh). Needs no Flutter.
#
# Exit status: 0 done; 2 bad arguments, a missing input or a non-empty <out-dir>.
set -euo pipefail

if [ "$#" -lt 3 ] || [ "$#" -gt 4 ]; then
  echo "usage: $0 <out-dir> <dist-dir> <corpora-dir> [<semver>]" >&2
  exit 2
fi
out=$1
dist=$2
corpora=$3
version=${4:-0.0.0}

if ! [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "error: '$version' is not a semver" >&2
  exit 2
fi
[ -d "$dist" ] || { echo "error: dist dir '$dist' not found" >&2; exit 2; }
[ -d "$corpora" ] || { echo "error: corpora dir '$corpora' not found" >&2; exit 2; }
if [ -e "$out" ] && { [ ! -d "$out" ] || [ -n "$(ls -A "$out")" ]; }; then
  echo "error: out dir '$out' exists and is not an empty directory" >&2
  exit 2
fi

mkdir -p "$out/renderer" "$out/corpora"
cp -R "$dist"/. "$out/renderer/"
cp -R "$corpora"/. "$out/corpora/"

{
  cat <<YAML
name: novel_glide_renderer_assets
description: Renderer bundle of novel_glide_renderer, for use as Flutter assets.
version: ${version}
publish_to: none

environment:
  sdk: ">=2.12.0 <4.0.0"

flutter:
  assets:
YAML
  # Flutter does not descend into a directory entry: list every directory.
  (cd "$out" && find renderer -type d | LC_ALL=C sort) | while read -r directory; do
    echo "    - $directory/"
  done
} > "$out/pubspec.yaml"
