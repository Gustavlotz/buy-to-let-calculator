#!/bin/bash
# New and changed lines on this branch need 80% coverage, lines and branches together.
# It covers the whole branch since it left main, not only this commit.
COVERAGE_THRESHOLD=80

check_coverage_ratchet() {
  local repo_root merge_base git_bin
  repo_root="$(git rev-parse --show-toplevel)"

  # A merge commit adds no lines of its own.
  if [ -f "$(git rev-parse --git-dir)/MERGE_HEAD" ]; then
    echo "  (merge commit, skipped)"
    return 0
  fi
  if ! git rev-parse -q --verify "origin/$BASE_BRANCH" >/dev/null; then
    echo "  ✗ origin/$BASE_BRANCH not found. Run: git fetch origin"
    return 1
  fi
  merge_base="$(git merge-base HEAD "origin/$BASE_BRANCH")"
  if [ "$(git rev-parse --abbrev-ref HEAD)" = "${PRE_HOOKS_BRANCH:-}" ]; then
    merge_base="$PRE_HOOKS_COMMIT"
  fi

  local changed_files=()
  while IFS= read -r f; do changed_files+=("$f"); done < <(
    git diff --cached --name-only --diff-filter=ACMR "$merge_base" -- 'app/*.ts' 'app/*.vue' \
      | grep -vE '\.(test|d)\.ts$'
  )
  if [ "${#changed_files[@]}" -eq 0 ]; then
    echo "  (no app files changed)"
    return 0
  fi

  git_bin="$(command -v git)"
  node "$repo_root/.githooks/lib/coverage-ratchet.mjs" \
    "$repo_root" "$repo_root/coverage/lcov.info" "$COVERAGE_THRESHOLD" "$merge_base" "$git_bin" "${changed_files[@]}"
}
