#!/bin/bash
# Double-click this file to test complete user workflows. Google Chrome opens, and you can watch it
# click and type. Do not use that window yourself. The results are saved in workflow_results.txt,
# with a picture of the end of each workflow in workflow_screenshots.
cd "$(dirname "$0")" || exit 1
. ./setup.sh
install workflow_tests
SERVER=""
trap '[ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null' EXIT
if ! curl -s --noproxy '*' -o /dev/null http://127.0.0.1:4002/api/health; then
    install frontend
    (cd frontend && node node_modules/vite/bin/vite.js build --logLevel warn) || stop "The pages could not be built. See the message above."
    (cd backend && exec node src/server.js >/dev/null) &
    SERVER=$!
    sleep 3
fi
node workflow_tests/run.js "$@" 2>&1 | tee workflow_results.txt
