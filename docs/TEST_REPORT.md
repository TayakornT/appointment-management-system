# Test report

**Appointment Management System**

**Student:** Tayakorn Taekrathok, Intelligent Innovation Engineering, Naresuan University

## Summary

| Group | Cases | Passed on the student's computer | File |
|---|---|---|---|
| Rules and API | 23 | 23 | `test_backend.command` |
| Integration | 37 | 37 | `integration_check.command` |
| Quality: functions, API, bugs, security, data | 56 | 56 | `quality_check.command` |
| User workflows in Google Chrome | 9 (38 steps) | 9 | `workflow_test.command` |
| **Total** | **125** | **125** | `run_all_tests.command` |

The student ran all tests on 31 December 2026 at 19:22. The original output is in `final_submission/07_Test_Results`.

The deployment settings were added after this run. All 125 tests were then repeated in the development environment of the AI assistant, and passed again.

## What was tested

| Area | Examples |
|---|---|
| Functions | Cancelling exactly 24 hours before the start, and one minute later |
| CRUD | Create, read, change and delete for customers, services, categories, staff and appointments |
| API endpoints | All 43 addresses with correct requests. Common wrong requests |
| Authentication | Registration, login, logout, expired login, new password |
| Authorization | What a visitor, a customer, a staff member and an administrator can open |
| Form validation | Dates, prices, names and passwords |
| Database | Every change is checked in the tables. Errors undo the whole change |
| Load | 8 people book, move and cancel 160 times at the same moment |
| Workflows | Four people use the application at the same time in a real browser |

## Bugs found and fixed

12 bugs were found in Phase 5 and fixed. The tests failed with the old version, and pass with the new one. The four most serious:

| Bug | Effect | Fix |
|---|---|---|
| BUG-06 | One customer could book the whole calendar | At most 5 upcoming appointments online |
| BUG-07 | A booking used a new price, although the page showed the old one | The price is compared before booking |
| BUG-08 | A customer could book at the moment of being made not active | Both changes wait for each other |
| BUG-11 | Typing a year could make the page empty | Only complete dates are used |

The complete list is in `docs/PHASE_5_TESTING_SECURITY.pdf`.

## Do the tests find mistakes?

In Phase 4, seven mistakes were put into a copy of the application, one at a time. The tests found six. One test was improved, and then all seven were found.

## Tests of the public site

| Check on 31 December 2026 | Result |
|---|---|
| `https://salon-chaba.onrender.com/api/health` | Backend ok, database ok |
| Services for visitors | 6 services are shown |
| Tables in the production database | All 11 tables |
| Sample appointments | 508 |
| Overlapping appointments | 0 |
| Appointments with a wrong history | 0 |
| Passwords that are not hashed | 0 |
| Special rights of the backend account | None |

These checks were done by the AI assistant, with read-only database queries through the Neon connection. `test_deployment.command` runs 14 checks and the 9 workflows on the public site, and saves `deployment_results.txt`.

## Not tested

- Safari, Firefox and real phones. Pages were checked in a narrow browser window.
- Many users over a long time. The free hosting service is small.
