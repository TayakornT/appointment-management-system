#!/bin/bash
# Double-click this file to test how the modules, the login, the permissions and the database work together.
# The application does not have to be running. The table is saved in integration_results.txt.
cd "$(dirname "$0")" || exit 1
. ./setup.sh
node backend/scripts/test-table.js integration 2>&1 | tee integration_results.txt
