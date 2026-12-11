#!/usr/bin/env bash
# Simulate GitHub PRs and deployment runs for the release CLI's bare test origin.
set -euo pipefail
dir=${RELEASE_FIXTURE:?}
remote() { git --git-dir="$dir/origin.git" "$@"; }
option() {
  local key=$1
  shift
  while (($# >= 2)); do
    if [[ $1 == "$key" ]]; then printf '%s\n' "$2"; return; fi
    shift
  done
  return 1
}
command="$1 $2"
shift 2
case "$command" in
  'pr list')
    base=$(option --base "$@")
    if [[ -f "$dir/open-$base" ]]; then echo 17; fi ;;
  'pr create')
    base=$(option --base "$@")
    head=$(option --head "$@")
    [[ ! -e "$dir/open-$base" ]]
    printf '%s\n%s\n' "$base" "$head" > "$dir/pr"
    touch "$dir/open-$base"
    echo https://github.com/example/test/pull/17 ;;
  'pr merge')
    [[ $1 == 17 ]]
    mapfile -t pr < "$dir/pr"
    base=$(remote rev-parse "${pr[0]}")
    head=$(remote rev-parse "${pr[1]}")
    [[ $head == "$(option --match-head-commit "$@")" ]]
    tree=$(remote merge-tree --write-tree "$base" "$head")
    sha=$(remote commit-tree "$tree" -p "$base" -p "$head" -m "$(option --subject "$@")" -m "$(option --body "$@")")
    remote update-ref "refs/heads/${pr[0]}" "$sha" "$base"
    printf '%s\n' "$sha" > "$dir/merge"
    rm "$dir/open-${pr[0]}" ;;
  'pr view') cat "$dir/merge" ;;
  'run list')
    branch=$(option --branch "$@")
    sha=$(option --commit "$@")
    workflow=$(option --workflow "$@")
    [[ $sha == "$(remote rev-parse "$branch")" ]]
    case "$branch:$workflow" in beta:deploy-beta.yml|master:deploy-prod.yml) ;; *) exit 1;; esac
    printf '%s\n' "$sha" > "$dir/run"
    echo 123 ;;
  'run watch')
    [[ $1 == 123 && " $* " == *' --exit-status '* ]]
    cat "$dir/run" >> "$dir/watched"
    [[ ! -e "$dir/failed-deployment" ]] ;;
  'run view')
    if [[ -e "$dir/conclusion" ]]; then cat "$dir/conclusion"; else echo success; fi ;;
  *) echo "Unexpected gh $command" >&2; exit 2 ;;
esac
