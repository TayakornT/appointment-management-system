#!/bin/bash
# Double-click this file on a Mac to start everything: PostgreSQL and the application.
cd "$(dirname "$0")" || exit 1
. ./setup.sh
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit((a === 20 && b >= 19) || (a === 22 && b >= 13) || a > 22 ? 0 : 1)' \
    || stop "The application needs Node.js 20.19, 22.13 or later. This computer has $(node -v). Install the LTS version from https://nodejs.org."

install frontend
(cd frontend && node node_modules/vite/bin/vite.js build --logLevel warn) || stop "The pages could not be built. See the message above."

# Closes a copy of this application that is still running, for example in another window.
# Only programs that were started from this folder are closed.
close_old() {
    local pid folder
    for pid in $(lsof -nP -t -iTCP:"$1" -sTCP:LISTEN 2>/dev/null); do
        folder=$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')
        case "$folder" in
            "$(pwd -P)"/*) echo "Closing the copy that was already running..."; kill "$pid" ;;
            *) stop "Port $1 is used by another program ($(ps -o comm= -p "$pid")). Close it and try again." ;;
        esac
        for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
    done
}
close_old 4002

(sleep 2; open http://127.0.0.1:4002) &
echo; cat demo_accounts.txt; echo
echo "Keep this window open while you use the application. Press Control+C to stop it."
cd backend && node src/server.js
