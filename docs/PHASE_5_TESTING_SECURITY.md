# Appointment Management System

**Phase 5: Testing and security**

| Task | Result |
|---|---|
| Test application functions | 9 function tests at the exact limits of the rules, 23 tests from Phase 3, and 9 workflows in a browser |
| Test API endpoints | 11 test cases. All 43 addresses of the backend were called with success, and with wrong requests |
| Identify and fix bugs | 12 bugs found and fixed. Each has a test, so that it cannot come back unnoticed |
| Review security controls | 15 tests, and a review of the code |
| Verify data integrity | 11 checks, including a stress test with 8 people at the same moment |

## Run the tests

Close the application, then double-click `run_all_tests.command`. It needs Google Chrome or Microsoft Edge, and takes a few minutes. The totals are in `all_results.txt`.

| File | Tests | Result file |
|---|---|---|
| `test_backend.command` | 23 tests of the rules and the API | `test_results.txt` |
| `integration_check.command` | 37 test cases of the modules together | `integration_results.txt` |
| `quality_check.command` | 56 test cases of this phase | `quality_results.txt` |
| `workflow_test.command` | 9 workflows in Google Chrome | `workflow_results.txt` |

All tests delete their own data. DATA-01 to DATA-08 only read, and look at your whole database.

## 1. Bugs found and fixed

The bugs were found in three ways: by sending unusual values to every address, by reading the code and testing each suspicion, and by using the pages in unusual ways. The tests ran against the old version first, and all of them failed there.

| No. | Bug | Effect | Severity | Fix |
|---|---|---|---|---|
| BUG-01 | A hidden zero character in a search | Error 500 | Low | The character is removed (`rules/options.js`) |
| BUG-02 | A specially shaped value in any form | Error 500 | Low | Only text and numbers are read (`middleware/validate.js`) |
| BUG-03 | A name of invisible characters was accepted | A customer who cannot be seen in the list | Low | A name needs a letter or number (`middleware/validate.js`) |
| BUG-04 | A customer could book two appointments at the same time | A staff member waits for nobody | Medium | New rule BR-10 (`services/appointments.service.js`) |
| BUG-05 | The same, with two requests at the same moment | As BUG-04 | Medium | The customer is locked while booking |
| BUG-06 | One customer could book the whole calendar | No free times for others | High | New rule BR-11: at most 5 upcoming appointments online |
| BUG-07 | A booking used a new price, although the page still showed the old one | The customer pays another price | High | The page sends the price it showed. A different price is refused with a message |
| BUG-08 | A customer was made not active at the moment of booking | An upcoming appointment of somebody who cannot log in. It happened in 10 of 10 tries | Medium | Both changes now wait for each other (`services/customers.service.js`) |
| BUG-09 | Time off in the past was saved | It was never shown, so it looked like an error | Low | Refused with a message |
| BUG-10 | Moving an appointment to the time it already has | The confirmation was lost | Medium | Refused with a message |
| BUG-11 | Typing a year in a date field | The date field disappeared, or the whole page became empty | High | Only complete dates are used (`DateInput` in `Shared.jsx`). A page with an error shows a message instead of nothing |
| BUG-12 | A search of more than 100 characters | The search field disappeared | Low | The field stops at 100 characters, and errors appear above the list |

BUG-01 to BUG-10 are tested by `quality_check.command`. BUG-11 and BUG-12 are tested by FLOW-9 in `workflow_test.command`.

## 2. Security review

| Area | Control | Tested by |
|---|---|---|
| SQL injection | All values are sent separately from the SQL | SEC-01 |
| Cross-site scripting | React shows names as text. The page policy allows only the application's own scripts | SEC-02 |
| Requests from other websites | The origin of every change is checked. The login cookie is `SameSite=Strict` | SEC-03, SEC-05 |
| Page inside another website | Refused by the browser | SEC-04 |
| Passwords | scrypt with a salt. Common passwords and the own name are refused | SEC-06, FUNC-08 |
| Logins | Random code in an `HttpOnly` cookie. The database has only its hash. Ends after 8 hours | SEC-05 to SEC-07 |
| Guessing and overload | 5 wrong passwords, then a wait of 15 minutes. At most 200 logins from one address in 10 minutes | SEC-10, SEC-11 |
| Access control | Role and owner are checked for every request | SEC-08, SEC-09, ROLE-01 to ROLE-10 |
| Input validation | One rule for each field. Unknown fields are ignored | SEC-09, BUG-02, BUG-03 |
| Database rights | The backend uses an account that cannot change tables or create users | SEC-12, DB-10 |
| Secrets | Not in the pages, not in the submitted files, not reachable in the browser | SEC-13, SEC-14 |
| Error messages | No technical details | API-11 |

`npm audit` found 0 known vulnerabilities in all packages on 31 December 2026.

### Check it yourself

Use only this application, on your own computer, with the demo accounts.

| Steps | Expected |
|---|---|
| As the administrator, search customers for `' OR 1=1 --` | No customer |
| As the administrator, add a customer named `<img src=x onerror=alert(1)>` | The name is shown as text and no window opens. Delete the customer afterwards |
| As the customer, type `#/customers` after the address | "Your account does not include this page" |
| As the customer, book two services at the same time | The second is refused |
| Log in 6 times with a wrong password for an email that nobody uses | A message to wait |

## 3. Data integrity

| ID | Verified |
|---|---|
| DATA-01 | No staff member has overlapping appointments |
| DATA-02 | Every appointment has a customer, a staff member and a service |
| DATA-03 | Every account has exactly one matching record |
| DATA-04, DATA-05 | Every history is complete and ends with the current status |
| DATA-06 | Times and lengths fit the 15-minute steps |
| DATA-07 | Nobody who is not active has upcoming appointments |
| DATA-08 | There is an active administrator |
| DATA-09 | The dashboard, the CSV and the database show the same numbers |
| DATA-10 | The database itself refuses wrong data |
| DATA-11 | 8 people book, move and cancel 160 times at the same moment: no overlaps, no wrong history, no server error |

DATA-11 failed before BUG-04 was fixed, because customers could overlap with themselves.

If DATA-07 fails on your computer, BUG-08 happened there earlier. Open the customer, and cancel or move the appointments.

## 4. Requirements and their tests

Requirement NFR-07 asks for a test of every "Must" requirement.

| Requirements | Tests |
|---|---|
| FR-01 to FR-04 Accounts | AUTH-01 to AUTH-07, API-02, FLOW-2 |
| FR-05, FR-06 Customers and staff | API-03, API-06, FLOW-1 |
| FR-07 to FR-09 Services | API-04, API-05, MOD-01 to MOD-03, FLOW-8 |
| FR-10, FR-11 Working hours and time off | API-07, MOD-04, BUG-09 |
| FR-12 Free times | FUNC-01 to FUNC-03 |
| FR-13, FR-14 Schedules | MOD-05, API-08, ROLE-03 |
| FR-15, FR-16 Booking | DB-01, FLOW-2, FLOW-6 |
| FR-17 No double bookings | DB-05, DATA-01, DATA-11 |
| FR-18 to FR-20 Move, cancel, delete | DB-02, DB-04, FUNC-04, FLOW-4, FLOW-5 |
| FR-21 Any available staff member | `test_backend.command` |
| FR-22 to FR-25 Status | FUNC-05, FUNC-06, DB-03, FLOW-3 |
| FR-26 to FR-28 Search, filters, pages | MOD-09, BUG-01, `test_backend.command` |
| FR-29 to FR-31 Dashboard and reports | MOD-07, DATA-09, API-09 |

## 5. Remaining risks

- On this computer, the application runs without https. The public site uses https, and does not start without `COOKIE_SECURE=true` (Phase 6).
- Registration shows when an email already has an account, and does not check that the email belongs to the person.
- Somebody can block the login of another person for 15 minutes with wrong passwords.
- There is no "forgot password" and no second login step.
- The limits for logins are kept in memory. A restart clears them.
- `demo_accounts.txt` has readable passwords. Delete the demo accounts before real use.
- Tests can miss mistakes. The tests of Phases 3 and 4 had all passed before these 12 bugs were found.

Claude, an AI assistant, wrote and ran the tests, and fixed the bugs. Run the tests yourself, and submit your own results.
