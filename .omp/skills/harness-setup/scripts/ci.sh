#!/bin/sh
# The guard in CI. Usage: ci.sh <commit of the change>, from the root of a checkout of the base branch.
# The CI file checks out the base branch first. So this script, the check script and its data are the
# base-branch copies, and a change cannot weaken them. The change is exported and read as data.
# A tool that is missing is reported and the run goes on.
change=$1
scripts=$(dirname "$0")
tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT
status=0

# An index of its own, because git archive would leave out a file that the change marks export-ignore.
GIT_INDEX_FILE="$tmp/index" git read-tree "$change" || exit 1
GIT_INDEX_FILE="$tmp/index" git checkout-index --all --prefix="$tmp/change/" || exit 1
node "$scripts/check.mjs" "$tmp/change" || status=1

# The Gate 2 summary names each of these lines.
git diff --name-only "HEAD...$change" -- .omp/approval-record.json .omp/config.yml .omp/skills/harness-setup \
	.github/workflows .gitlab-ci.yml .gitleaks.toml .gitleaksignore | sed 's/^/CHANGED guard file: /'

# shortcut: fetches the linux x64 build only; on another runner the scan is reported missing.
gitleaks_version=8.30.1
gitleaks_sha256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
if ! command -v gitleaks >/dev/null; then
	url="https://github.com/gitleaks/gitleaks/releases/download/v$gitleaks_version/gitleaks_${gitleaks_version}_linux_x64.tar.gz"
	mkdir "$tmp/bin"
	curl -sSfL "$url" -o "$tmp/gitleaks.tar.gz" &&
		echo "$gitleaks_sha256  $tmp/gitleaks.tar.gz" | sha256sum -c - >/dev/null &&
		tar -xzf "$tmp/gitleaks.tar.gz" -C "$tmp/bin" gitleaks &&
		PATH="$tmp/bin:$PATH"
fi
# gitleaks reads its config from the working tree, which is the base branch.
if command -v gitleaks >/dev/null; then
	gitleaks git --log-opts="HEAD..$change" --redact --verbose --no-banner . || status=1
else
	echo "MISSING gitleaks: the secrets scan did not run"
fi

# The audit step: one audit per lock file outside the dot folders, which hold pinned copies.
find "$tmp/change" -name '.?*' -prune -o \( -name package-lock.json -o -name bun.lock \) -print >"$tmp/locks"
while read -r lock; do
	case $lock in */bun.lock) tool=bun ;; *) tool=npm ;; esac
	if command -v "$tool" >/dev/null; then
		(cd "$(dirname "$lock")" && "$tool" audit) || status=1
	else
		echo "MISSING $tool: no audit of ${lock#"$tmp/change/"}"
	fi
done <"$tmp/locks"
exit $status
