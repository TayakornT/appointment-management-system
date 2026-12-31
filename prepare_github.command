#!/bin/bash
# Double-click this file before you publish the code on GitHub. It makes sure that no password is
# in the code, and prepares the first version (commit). It does not publish anything itself.
# Run it again after every change of the code.
cd "$(dirname "$0")" || exit 1
stop() { echo; echo "STOP: $1"; exit 1; }
git --version >/dev/null 2>&1 || stop "Git is not installed. A window may have opened: choose Install, wait until it has finished, then run this file again."
[ -d .git ] || git init -q -b main || stop "The folder could not be prepared."

echo "1 of 3: looking for files that must stay private"
FILES=$(git ls-files --cached --others --exclude-standard)
echo "$FILES" | grep -E '(^|/)(\.env|\.env\.[^e].*|demo_accounts\.txt|deployment_url\.txt)$|_results\.txt$|\.(pem|key)$' && stop "The files above must not be published."

echo "2 of 3: looking for passwords inside the files"
SECRETS=$(mktemp); trap 'rm -f "$SECRETS"' EXIT
{ sed -nE 's/^(DB_PASSWORD|DB_APP_PASSWORD|DATABASE_URL|ADMIN_PASSWORD)=//p' backend/.env; awk '/@example.com/{print $NF}' demo_accounts.txt; } 2>/dev/null | awk 'length >= 8' > "$SECRETS"
if [ -s "$SECRETS" ]; then echo "$FILES" | tr '\n' '\0' | xargs -0 grep -lFf "$SECRETS" -- 2>/dev/null && stop "The files above contain a real password."; fi
# Addresses of databases with a password, and keys of well-known services. Examples in capital letters are fine.
FOUND=$(echo "$FILES" | tr '\n' '\0' | xargs -0 grep -nIE 'postgres(ql)?://[a-z][^: ]*:[^@ ]{6,}@|-----BEGIN [A-Z ]*PRIVATE KEY|\b(npg_|rnd_|ghp_|github_pat_)[A-Za-z0-9]{10,}' -- /dev/null 2>/dev/null | cut -d: -f1,2)
[ -n "$FOUND" ] && echo "$FOUND" && stop "These lines look like a secret (file:line)."
echo "       No passwords found in $(echo "$FILES" | wc -l | tr -d ' ') files."

echo "3 of 3: saving this version"
git config user.name >/dev/null || git config user.name "Student"
git config user.email >/dev/null || git config user.email "student@users.noreply.github.com"
git add -A && { git diff --cached --quiet && echo "       Nothing has changed since the last version." || git commit -q -m "Appointment Management System" ; } || stop "The version could not be saved."
echo
echo "Ready. Now publish it with Visual Studio Code:"
echo "  First time:   Source Control (the branch symbol on the left) > Publish Branch > private repository"
echo "  Later times:  Source Control > Sync Changes"
[ "$1" = "--no-open" ] || open -a "Visual Studio Code" . 2>/dev/null
