#!/bin/bash
# Double-click this file to test the business rules and the API. The results are saved in test_results.txt.
cd "$(dirname "$0")" || exit 1
. ./setup.sh
(cd backend && node --test --test-concurrency=1 --test-reporter=spec test/*.test.js) 2>&1 | tee test_results.txt
