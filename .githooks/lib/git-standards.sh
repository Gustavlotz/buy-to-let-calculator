# Shared by pre-commit (branch name) and commit-msg (commit message).
BRANCH_TYPES_RE='feature|bugfix|hotfix|chore|docs|style|refactor|perf|test|build|ci|revert'
BRANCH_NAME_RE="^(${BRANCH_TYPES_RE})/[a-z0-9][a-z0-9.-]*\$"
COMMIT_TYPES_RE='feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert'
COMMIT_MSG_RE="^(${COMMIT_TYPES_RE})(\\([a-z0-9-]+\\))?!?: .+"
BASE_BRANCH='main'
MIN_COMMIT_DESCRIPTION_LEN=15

# This branch is stacked on PR #1, which is older than the hooks, so only code added after
# PRE_HOOKS_COMMIT counts as new. Delete both lines once PR #1 is merged.
PRE_HOOKS_BRANCH='chore/local-checks'
PRE_HOOKS_COMMIT='7736894'
