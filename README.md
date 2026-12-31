# Appointment Management System

Project 3: a web application for a small salon. Customers book free times, staff follow their schedule, and administrators manage services and see reports.

**Public address:** https://salon-chaba.onrender.com

All parts of the submission are in `final_submission`.

## Start

Double-click `start_app.command` on a Mac with Docker Desktop and Node.js 20.19, 22.13, 24 or later. It opens http://127.0.0.1:4002. The demo accounts are in `demo_accounts.txt`.

| File | Job |
|---|---|
| `start_app.command` | Starts the database and the application |
| `test_backend.command` | Tests the business rules and the API, and saves `test_results.txt` |
| `integration_check.command` | Tests the modules, login, permissions and database together, and saves `integration_results.txt` |
| `quality_check.command` | Tests functions, every API address, fixed bugs, security and data integrity, and saves `quality_results.txt` |
| `workflow_test.command` | Tests 9 user workflows in Google Chrome, and saves `workflow_results.txt` and pictures |
| `run_all_tests.command` | Runs all four tests, and saves the totals in `all_results.txt` |
| `prepare_github.command` | Checks that no password is in the code, and saves a version for GitHub |
| `test_deployment.command` | Tests the public site, and saves `deployment_results.txt` |

## Documents

| Phase | Document |
|---|---|
| 1. Requirement analysis | `docs/PHASE_1_REQUIREMENTS.md`, `docs/PHASE_1_REQUIREMENTS.pdf` |
| 2. System design | `docs/PHASE_2_DESIGN.md`, `docs/PHASE_2_DESIGN.pdf` |
| 3. Application development | `docs/PHASE_3_DEVELOPMENT.md`, `docs/PHASE_3_DEVELOPMENT.pdf` |
| 4. Integration | `docs/PHASE_4_INTEGRATION.md`, `docs/PHASE_4_INTEGRATION.pdf` |
| 5. Testing and security | `docs/PHASE_5_TESTING_SECURITY.md`, `docs/PHASE_5_TESTING_SECURITY.pdf` |
| 6. Deployment | `docs/PHASE_6_DEPLOYMENT.md`, `docs/PHASE_6_DEPLOYMENT.pdf` |

The diagrams are in `docs/diagrams`. The first screen designs are in `docs/screens-html/index.html`.

## Never share

`backend/.env` and `demo_accounts.txt` contain passwords. Do not submit them. `.gitignore` keeps them out of the repository. The passwords of the public site are only in the dashboards of Render and Neon.
