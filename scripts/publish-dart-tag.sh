#!/usr/bin/env bash
# Usage: publish-dart-tag.sh <semver>
#
# Run from the repository root, after `npm run build` and, in dart/,
# `dart run build_runner build`. Publishes the tag
# dart-v<semver>, which points at a commit with no parent that holds only the
# Dart package stage-dart-package.sh lays out: dart/'s code and the built
# page beside it. A Flutter app pins that tag as a git dependency.
#
# The commit is built with a temporary index and git plumbing: the work tree,
# the index and every branch stay as they are, and only the tag is pushed.
#
# The author and committer come from GIT_AUTHOR_NAME, GIT_AUTHOR_EMAIL,
# GIT_COMMITTER_NAME and GIT_COMMITTER_EMAIL, else from `git config user.name`
# and `user.email`. With none of them git stops (user.useConfigOnly), so the
# commit never carries an identity guessed from the host name.
#
# A tag is never moved. When the tag exists on origin or here, its tree is
# compared with the tree just built: the same tree is a finished publish (exit
# 0, so a rerun of a half-failed job completes), another tree is an error.
#
# Exit status: 0 published or already published; 1 refused, the staging's
# asset and generated-file checks included; 2 bad arguments or a missing input;
# any other non-zero status is a git command's own failure.
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <semver>" >&2
  exit 2
fi
version=$1
tag="dart-v${version}"
ref="refs/tags/${tag}"
here=$(cd "$(dirname "$0")" && pwd)

if ! [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "error: '$version' is not a semver" >&2
  exit 2
fi

git_dir=$(git rev-parse --absolute-git-dir)
work=$(mktemp -d)
index=$(mktemp -u)
trap 'rm -rf "$work" "$index"' EXIT

"$here/stage-dart-package.sh" "$work/stage" "$version"

# The tree of the staged files, from a throwaway index.
tree=$(cd "$work/stage" \
  && GIT_DIR=$git_dir GIT_WORK_TREE=$work/stage GIT_INDEX_FILE=$index git add -A -f . \
  && GIT_DIR=$git_dir GIT_INDEX_FILE=$index git write-tree)

remote_line=$(git ls-remote --tags origin "$ref")
remote_sha=${remote_line%%[[:space:]]*}
local_sha=$(git rev-parse -q --verify "$ref" || true)

if [ -n "$remote_sha" ] && [ -z "$local_sha" ]; then
  # Only the tag is fetched, never a branch.
  git fetch -q origin "${ref}:${ref}"
  local_sha=$(git rev-parse --verify "$ref")
fi

if [ -n "$local_sha" ]; then
  if [ -n "$remote_sha" ] && [ "$remote_sha" != "$local_sha" ]; then
    echo "error: ${tag} points at different commits here and on origin; nothing changed" >&2
    exit 1
  fi
  if [ "$(git rev-parse "${ref}^{tree}")" != "$tree" ]; then
    echo "error: ${tag} already exists with other content; tags are never overwritten," \
      "publish a new version instead" >&2
    exit 1
  fi
  if [ -n "$remote_sha" ]; then
    echo "${tag} is already published with the same content"
    exit 0
  fi
  # A local tag with the same content that never reached origin: push it.
  git push origin "${ref}:${ref}"
  echo "published ${tag} -> ${local_sha}"
  exit 0
fi

commit=$(git -c user.useConfigOnly=true commit-tree "$tree" -m "novel_glide_renderer ${version}")
git tag "$tag" "$commit"
if ! git push origin "${ref}:${ref}"; then
  # This run created the tag, so removing it is safe.
  git tag -d "$tag" >/dev/null
  echo "error: push failed; the local tag was removed" >&2
  exit 1
fi
echo "published ${tag} -> ${commit}"
