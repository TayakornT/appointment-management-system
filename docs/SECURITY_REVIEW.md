# Security review

**Appointment Management System**

**Student:** Tayakorn Taekrathok, Intelligent Innovation Engineering, Naresuan University

## Method

An AI assistant read the code, sent unusual values to every address, and wrote 15 security tests (SEC-01 to SEC-15) and 10 permission tests (ROLE-01 to ROLE-10). All tests pass. Only the student's own application and temporary test accounts were used.

## Controls

| Risk | Protection | Test |
|---|---|---|
| SQL injection | Values are sent separately from the SQL | SEC-01 |
| Cross-site scripting | React shows names as text. A policy allows only the application's own scripts | SEC-02 |
| Requests from other websites | The origin is checked, and the cookie is `SameSite=Strict` | SEC-03, SEC-05 |
| Page inside another website | Refused by a header | SEC-04 |
| Stolen database | Passwords are scrypt hashes with a salt. Logins are stored as hashes | SEC-06 |
| Guessed passwords | 5 wrong passwords, then a wait of 15 minutes. Easy passwords are refused | SEC-10, FUNC-08 |
| Overload with logins | 200 logins from one address in 10 minutes | SEC-11 |
| Access to other people's data | The role and the owner are checked for every request | SEC-08, SEC-09, ROLE-01 to ROLE-10 |
| Wrong input | One rule for each field. Unknown fields are ignored | SEC-09, BUG-02, BUG-03 |
| Too many database rights | The backend uses an account that cannot change tables | SEC-12, DB-10 |
| Published secrets | Secrets are only in the settings of the hosting services | SEC-13, SEC-14 |

## Findings

| Finding | Severity | Status |
|---|---|---|
| One customer could block the whole calendar (BUG-06) | High | Fixed |
| A price could change between the page and the booking (BUG-07) | High | Fixed |
| A blocked customer could keep a new booking (BUG-08) | Medium | Fixed |
| Two kinds of unusual input caused server errors (BUG-01, BUG-02) | Low | Fixed |
| Names of invisible characters (BUG-03) | Low | Fixed |

`npm audit` found 0 known vulnerabilities on 31 December 2026.

## Production

| Control | How |
|---|---|
| https | Render provides the certificate. Browsers then use only https for one year |
| Login cookie | Sent only over https. The application does not start without this setting |
| Database connection | Encrypted, and the certificate is checked |
| Secrets | Typed into the dashboard of Render by the student. `render.yaml` has only their names |
| Code on GitHub | `prepare_github.command` searches for passwords before each version |

A read-only check of the production database found no plain passwords, and no special rights for the backend account.

## Remaining risks

- Registration shows when an email already has an account, and does not confirm the email.
- Somebody can block the login of another person for 15 minutes.
- There is no "forgot password" and no second login step.
- The login limits are kept in memory. A restart clears them.
- The free database keeps only 6 hours of history. A real salon needs backups.
- Tests and an AI review can miss problems. A real system also needs a review by a specialist.
