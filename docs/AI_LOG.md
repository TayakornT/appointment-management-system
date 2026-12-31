# AI prompt and development log

**Appointment Management System**

**Student:** Tayakorn Taekrathok, Intelligent Innovation Engineering, Naresuan University

## Tool

Claude, an AI assistant by Anthropic, in the Claude app. It could write and run code in its own workspace, and save files in the project folder on the student's Mac.

## Prompts and results

All work was done on 31 December 2026. The prompts for the phases were the texts of the assignment. Times are in Thailand time.

| Time | Prompt | Result |
|---|---|---|
| 16:33 | "PROJECT 3: APPOINTMENT MANAGEMENT SYSTEM ... PHASE 1: REQUIREMENT ANALYSIS ... create a new folder." | 31 requirements, 14 user stories, 9 business rules |
| 16:43 | "Create a system architecture diagram. Design the database ERD. Identify application modules. Design important user interfaces." | Diagrams, 8 modules, 6 screens for computer and phone |
| 16:52 | "PHASE 3: APPLICATION DEVELOPMENT ... Develop the frontend. Develop backend APIs. Create database tables. Implement CRUD operations. Implement business logic." | Working application, 23 tests |
| 17:17 | "PHASE 4: INTEGRATION ... Connect all application modules. Implement authentication. Implement authorization. Verify database operations. Test important user workflows." | Phone customers can be connected to accounts, 37 integration tests, 8 workflows |
| 19:06 | "PHASE 5: TESTING AND SECURITY ... Test application functions. Test API endpoints. Identify and fix bugs. Review security controls. Verify data integrity." | 12 bugs fixed, 56 more tests, a ninth workflow |
| 19:37 | "PHASE 6: DEPLOYMENT ... Never include database passwords, private API keys, or other secrets in public repositories." | Production settings, `render.yaml`, publish check, deployment test |
| 19:45 | "write a guide on how to run this be very east" | `HOW_TO_RUN.md` |
| 19:46 | "i meant on a suitable platform" | `HOW_TO_PUT_ONLINE.md` |
| 19:49 | "Help me install the connector or plugin for Neon and then use it to start working with branch ... of my Neon project ..." | Read-only check of the production database |
| 19:59 | "PHASE 7: PRESENTATION ..." | Presentation and this submission |

## Who did what

| Student | AI assistant |
|---|---|
| Gave the tasks, and the rule about secrets | Wrote the requirements, design, code, tests and documents |
| Ran the application and all tests on his own computer | Ran the tests in its workspace, and repeated them after each fix |
| Corrected the AI when it misunderstood a request | Suggested the salon as the example, and the business rules |
| Created the accounts at GitHub, Neon and Render | Prepared the settings, but never saw the passwords |
| Published the code and deployed the application | Checked the public site and the database |

## Mistakes of the AI, and how they were found

| Mistake | Found by | Correction |
|---|---|---|
| Two pages could disappear while a date was typed | Testing pages in unusual ways | Phase 5, BUG-11 |
| The requirements forgot a limit for one customer | Trying to fill the calendar | New rule BR-11 |
| A test could not notice one kind of error | Putting mistakes into the code on purpose | Phase 4, DB-06 improved |
| A database command needed superuser rights, so the first start in production would have failed | A rehearsal with a production-like database | Phase 6, `migrate.js` |
| The secret search stopped even without a finding | The same rehearsal | Phase 6, `prepare_github.command` |
| The guide explained the wrong thing | The student | Second guide for putting the application online |

## What this shows

- Clear tasks gave good first results, but not free of mistakes. All tests of Phases 3 and 4 had passed before the 12 bugs were found.
- An AI also writes wrong tests. Tests must be tested too.
- Secrets stay with people. No password was given to the AI for the deployment.
- The problem description is based on assumptions. A real salon owner was not asked.
