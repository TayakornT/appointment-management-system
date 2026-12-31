#!/bin/bash
# Double-click this file to test the functions, every API address, the fixed bugs, the security
# controls and the integrity of the data. The table is saved in quality_results.txt.
cd "$(dirname "$0")" || exit 1
. ./setup.sh
node backend/scripts/test-table.js quality 2>&1 | tee quality_results.txt
