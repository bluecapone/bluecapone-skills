#!/bin/sh
# doctor: the verify step of harness-setup, run alone. Read-only. Usage: doctor.sh, from any folder of the repo.
# It runs the check script on the working tree, reports each guard at commit and prints the status block.
# The exit status is the status of the check script. A guard that is missing is reported and does not change it.
scripts=$(cd "$(dirname "$0")" && pwd)
cd "$(git rev-parse --show-toplevel)" || exit 1
node "$scripts/check.mjs" .
status=$?

hooks=.omp/skills/harness-setup/hooks
if [ "$(git config --local core.hooksPath)" = "$hooks" ]; then
	echo "ok hook"
else
	echo "MISSING hook: core.hooksPath of this repo is not $hooks, so no check runs at commit"
fi
if command -v gitleaks >/dev/null; then
	echo "ok gitleaks"
else
	echo "MISSING gitleaks: the secrets scan does not run at commit"
fi
if grep -qs 'harness-setup/scripts/ci.sh' .github/workflows/*.yml .gitlab-ci.yml; then
	echo "ok ci"
else
	echo "MISSING ci: no CI file runs harness-setup/scripts/ci.sh"
fi
echo
node "$scripts/setup.mjs" status
exit $status
