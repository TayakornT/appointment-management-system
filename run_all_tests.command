#!/bin/bash
# Double-click this file to run every test of the project. Google Chrome opens for the last part.
# Close the application first, so that the newest version is tested.
cd "$(dirname "$0")" || exit 1
if curl -s --noproxy 127.0.0.1 -o /dev/null http://127.0.0.1:4002/api/health; then
    echo "The application is still running. Close its window first, then run this file again."; exit 1
fi
echo "1 of 4: rules and API";            ./test_backend.command >/dev/null
echo "2 of 4: modules together";         ./integration_check.command >/dev/null
echo "3 of 4: security, API and data";   ./quality_check.command >/dev/null
echo "4 of 4: user workflows in Chrome"; ./workflow_test.command "$@" >/dev/null
{
    echo "ALL TESTS, $(date '+%d/%m/%Y, %H:%M')"
    echo
    echo "Rules and API:    $(sed -nE 's/.* pass ([0-9]+)$/\1/p' test_results.txt) passed, $(sed -nE 's/.* fail ([0-9]+)$/\1/p' test_results.txt) failed"
    echo "Integration:      $(tail -1 integration_results.txt)"
    echo "Quality:          $(tail -1 quality_results.txt)"
    echo "User workflows:   $(tail -1 workflow_results.txt)"
} | tee all_results.txt
echo "The details are in the files that end with _results.txt."
