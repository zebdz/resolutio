#!/usr/bin/env bash
# Tag a dev release once and promote its exact Git tree using the existing
# GitHub PR and deployment workflows. An interrupted command can be repeated.
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
tree() { git rev-parse --verify "$1^{tree}"; }
package_version() { git show "$1:package.json" | jq -er '.version'; }

stable_version='(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)'
if [[ $# == 1 && $1 == verify-build ]]; then
  # GitHub can advance the PR base after the local merge preview. Check the
  # actual checkout before building or deploying a marked release.
  tag=$(git log -1 --format='%(trailers:key=Release-Tag,valueonly)')
  [[ -n "$tag" ]] || exit 0
  [[ $tag =~ ^v${stable_version}$ && $tag == "v$(package_version HEAD)" ]] ||
    die "The release tag and package version disagree."
  git fetch --no-tags origin "refs/tags/$tag:refs/tags/$tag"
  [[ $(tree HEAD) == "$(tree "$tag")" ]] || die "The deployment checkout differs from $tag."
  exit 0
fi
[[ $# == 2 && $2 =~ ^${stable_version}$ ]] || die "Usage: yarn release:{beta,prod} X.Y.Z"
stage=$1
version=$2
tag="v$version"
case "$stage" in
  beta) source=dev; target=beta ;;
  prod) source=beta; target=master ;;
  *) die "Unknown release stage: $stage" ;;
esac

# Bind GitHub operations to the same repository as the Git pushes.
url=$(git config --get remote.origin.url)
case "$url" in
  git@github.com:*) repo=${url#git@github.com:} ;;
  https://github.com/*) repo=${url#https://github.com/} ;;
  ssh://git@github.com/*) repo=${url#ssh://git@github.com/} ;;
  *) die "Expected a GitHub origin for this release." ;;
esac
repo=${repo%.git}
[[ $repo =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || die "Invalid GitHub origin."
export GH_REPO="github.com/$repo" GH_PROMPT_DISABLED=1
cd "$(git rev-parse --show-toplevel)"
fetch_branches() {
  git fetch --no-tags origin "refs/heads/$source:refs/remotes/origin/$source" \
    "refs/heads/$target:refs/remotes/origin/$target"
}
fetch_branches
remote_tag=$(git ls-remote --refs origin "refs/tags/$tag")
if [[ -n "$remote_tag" ]]; then
  git fetch --no-tags origin "refs/tags/$tag:refs/tags/$tag"
fi

prepare_beta() (
  # Two local invocations share a checkout, index and manifest during the bump.
  exec 9>"$(git rev-parse --git-path resolutio-release.lock)"
  flock -n 9 || die "Another release is preparing this checkout."
  [[ $(git branch --show-current) == dev ]] || die "Run the beta release from dev."
  git merge-base --is-ancestor origin/dev HEAD || die "Reconcile local dev with origin/dev first."
  local current dirty release_sha
  current=$(package_version HEAD)
  dirty=$(git status --porcelain)
  if [[ -n "$dirty" ]]; then
    # A failed commit hook can leave exactly the intended version bump staged.
    [[ $dirty == ' M package.json' || $dirty == 'M  package.json' ]] &&
      [[ $current != "$version" ]] &&
      [[ $(jq -er '.version' package.json) == "$version" ]] &&
      diff -q <(git show HEAD:package.json | jq -S 'del(.version)') \
        <(jq -S 'del(.version)' package.json) >/dev/null ||
      die "Commit pending work before releasing."
  fi
  if git show-ref --verify --quiet "refs/tags/$tag"; then
    [[ $(git rev-parse "$tag^{commit}") == "$(git rev-parse HEAD)" && $current == "$version" ]] ||
      die "$tag already identifies another release."
  fi
  if [[ $current != "$version" ]]; then
    [[ $(printf '%s\n' "$current" "$version" | sort -V | tail -1) == "$version" ]] ||
      die "$version must be newer than $current."
    npm pkg set "version=$version"
    git add -- package.json
    systemd-run --user --scope -p MemoryMax=20G -p MemorySwapMax=2G -- \
      env VITEST_MAX_WORKERS=4 git commit -m "chore(release): bump version to $version"
  fi
  release_sha=$(git rev-parse HEAD)
  [[ $(package_version "$release_sha") == "$version" ]] || die "The version commit does not contain $version."
  if ! git show-ref --verify --quiet "refs/tags/$tag"; then
    git tag -a "$tag" -m "Release $tag" "$release_sha"
  fi
  [[ $(git rev-parse "$tag^{commit}") == "$release_sha" ]] || die "$tag identifies a different commit."
  git -c push.followTags=false push --atomic origin "$release_sha:refs/heads/dev" "refs/tags/$tag"
)

watch_deployment() {
  local branch=$1 sha=$2 workflow run_id attempt
  case "$branch" in
    beta) workflow=deploy-beta.yml ;;
    master) workflow=deploy-prod.yml ;;
  esac
  echo "Waiting for $workflow on $sha"
  for ((attempt=0; attempt<36; attempt++)); do
    run_id=$(gh run list --workflow "$workflow" --branch "$branch" --commit "$sha" \
      --limit 1 --json databaseId --jq '.[0].databaseId // empty')
    if [[ -n "$run_id" ]]; then
      gh run watch "$run_id" --exit-status
      [[ $(gh run view "$run_id" --json conclusion --jq .conclusion) == success ]] ||
        die "$workflow run $run_id did not succeed."
      return
    fi
    sleep 5
  done
  die "No $workflow run found for $sha. Retry this release command."
}

promote() {
  local source_sha=$1 base_sha=$2 merge_tree pr url deployed_sha
  if git merge-base --is-ancestor "$source_sha" "$base_sha"; then
    deployed_sha=$base_sha
  else
    merge_tree=$(git merge-tree --write-tree "$base_sha" "$source_sha") ||
      die "Resolve the $source to $target merge conflict before releasing."
    [[ $merge_tree == "$release_tree" ]] || die "The proposed $target merge changes the contents of $tag."
    pr=$(gh pr list --state open --base "$target" --head "$source" --json number,isCrossRepository \
      --jq 'map(select(.isCrossRepository == false))[0].number // empty')
    if [[ -z "$pr" ]]; then
      url=$(gh pr create --base "$target" --head "$source" --title "Release $tag to $target" \
        --body "Promote the contents of $tag from $source to $target.")
      pr=${url##*/}
    fi
    [[ $pr =~ ^[0-9]+$ ]] || die "Could not identify the $source to $target PR."
    gh pr merge "$pr" --merge --match-head-commit "$source_sha" \
      --subject "chore(release): promote $tag to $target" --body "Release-Tag: $tag"
    deployed_sha=$(gh pr view "$pr" --json mergeCommit --jq '.mergeCommit.oid // empty')
    [[ -n "$deployed_sha" ]] || die "PR #$pr is awaiting merge. Retry after it merges."
  fi
  fetch_branches
  [[ $(git rev-parse "origin/$target") == "$deployed_sha" && $(tree "$deployed_sha") == "$release_tree" ]] ||
    die "$target no longer matches this promotion of $tag."
  watch_deployment "$target" "$deployed_sha"
  [[ $(git ls-remote --heads origin "refs/heads/$target" | cut -f1) == "$deployed_sha" ]] ||
    die "$target moved during deployment."
  echo "$tag deployed to $target at $deployed_sha"
}

if [[ $stage == beta ]]; then
  prepare_beta
  source_sha=$(git rev-parse "$tag^{commit}")
elif [[ -z "$remote_tag" ]]; then
  die "Publish $tag to beta first."
else
  source_sha=$(git rev-parse "origin/$source")
fi
release_tree=$(tree "$tag")
[[ $(package_version "$tag") == "$version" ]] || die "$tag has a different package version."
git merge-base --is-ancestor "$tag^{commit}" "$source_sha" &&
  [[ $(tree "$source_sha") == "$release_tree" ]] || die "$source does not contain the tagged release contents."
if [[ $stage == prod ]]; then
  watch_deployment beta "$source_sha"
  fetch_branches
  [[ $(git rev-parse origin/beta) == "$source_sha" ]] || die "Beta moved during verification."
fi
promote "$source_sha" "$(git rev-parse "origin/$target")"
