#!/bin/bash
# Double-click this file after the deployment. It checks the public site, and then runs the user
# workflows there in Google Chrome. The results are saved in deployment_results.txt.
# The password that you type is not shown, saved or sent anywhere except to your own site.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
stop() { echo; echo "$1"; exit 1; }
command -v node >/dev/null || stop "Node.js was not found."
OLD=$(cat deployment_url.txt 2>/dev/null)
read -r -p "Address of your site, for example https://salon-chaba.onrender.com ${OLD:+[$OLD] }: " SITE
SITE=${SITE:-$OLD}
SITE=$(printf '%s' "$SITE" | tr -d ' ' | sed -E 's#^http:#https:#; s#/+$##; s#/\#.*$##')
[[ "$SITE" == https://* ]] || stop "The address must start with https://"
echo "$SITE" > deployment_url.txt
read -r -p "Email of the administrator: " TEST_EMAIL
read -r -s -p "Password of the administrator (it is not shown while you type): " TEST_PASSWORD; echo; echo
export SITE TEST_EMAIL TEST_PASSWORD
[ -d workflow_tests/node_modules ] || npm ci --prefix workflow_tests --no-fund --no-audit >/dev/null || stop "The test tools could not be installed."
{
    node workflow_tests/deployment-check.js && {
        echo; echo "USER WORKFLOWS ON THE PUBLIC SITE"
        node workflow_tests/run.js "$@"
    }
} 2>&1 | tee deployment_results.txt
