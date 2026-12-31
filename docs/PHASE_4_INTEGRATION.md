# Appointment Management System

**Phase 4: Integration**

This phase connects the last parts of the application and proves that everything works together.

| Task | How it was done | Proof |
|---|---|---|
| Connect all application modules | Section 1 | MOD-01 to MOD-09 |
| Implement authentication | Section 2 | AUTH-01 to AUTH-08 |
| Implement authorization | Section 3 | ROLE-01 to ROLE-10 |
| Verify database operations | Section 4 | DB-01 to DB-10 |
| Test important user workflows | Section 5 | FLOW-1 to FLOW-8 |

## Run the tests

Phase 5 added a ninth workflow, so the newest version shows 9 of 9.

Close the window of the application first if it was started before this phase.

| Double-click | What it does | Result file |
|---|---|---|
| `integration_check.command` | 37 test cases with the real backend and database. Takes a few seconds | `integration_results.txt`, with expected and actual results |
| `workflow_test.command` | 8 workflows in Google Chrome. You can watch it click and type | `workflow_results.txt`, and pictures in `workflow_screenshots` |

Both create their own test data and delete it at the end. `workflow_test.command` needs Google Chrome or Microsoft Edge.

## 1. Connected modules

| Module | Connected with | Effect |
|---|---|---|
| Services | Booking | A new service can be booked at once. A hidden one cannot |
| Staff | Services, Booking | Only people who can do the service are offered |
| Scheduling | Booking | Working hours and time off decide which times are free |
| Booking | Scheduling | A booking appears in the schedule of the staff member |
| Booking status | Scheduling | A cancelled time is free for others |
| Booking status | Reports | A completed appointment adds its price to the dashboard |
| Accounts | Customers | A registration creates the account and the customer record together |

**New in this phase**

- **Phone customers with a later account:** before, a customer who booked by phone and then registered had two records. An administrator can now open the phone customer and choose **Connect to an online account**. All appointments move to the account.
- **Customer to appointments:** the customer form has a link to the appointments of that customer.
- **Dashboard to appointments:** **Answer bookings** opens the list of Pending appointments.

## 2. Authentication

| Part | How it works | File in `backend/src` |
|---|---|---|
| Registration | Creates the account and the customer record in one step. If one fails, neither is saved | `services/auth.service.js` |
| Passwords | Only salted scrypt hashes are stored | `rules/password.js` |
| Login | A random code in a cookie that scripts cannot read. The database stores only a hash of the code | `middleware/sessionCookie.js` |
| Logout | The login is deleted on the server, so the old cookie is useless | `services/auth.service.js` |
| Expiry | A login ends after 8 hours | `services/auth.service.js` |
| Guessing | After 5 wrong passwords, the email must wait 15 minutes | `rules/loginLimit.js` |

A new password ends the logins on other devices. A person who is made not active is logged out at once.

## 3. Authorization

The backend checks every request in this order:

1. Is there a valid login? If not: status 401.
2. May this role use this address? If not: status 403.
3. Does this appointment belong to this person? If not: status 404, the same as an appointment that does not exist.
4. Do the business rules allow the change now? If not: status 409 with the reason.

| Action | Visitor | Customer | Staff | Administrator |
|---|---|---|---|---|
| See the services | 200 | 200 | 200 | 200 |
| See the customers | 401 | 403 | 403 | 200 |
| See the schedule | 401 | 403 | 200, own | 200, all |
| See free times | 401 | 200 | 403 | 200 |
| Download the report | 401 | 403 | 403 | 200 |

The role is read from the database for every request, so a changed role works at once.

## 4. Database operations

The tests change data through the application, and then look directly into the database.

| ID | Verified |
|---|---|
| DB-01 | Create: a booking is saved with the right customer, staff member, service, price and time |
| DB-02 | Update: a move changes the time, and the old time is in the history |
| DB-03 | Every status change is one row in the history, with the person and reason |
| DB-04 | Delete: an appointment and its history disappear together |
| DB-05 | Two bookings for one time: only one is kept |
| DB-06 | An error in the middle of a change undoes all of it |
| DB-07 | A staff member with appointments cannot be deleted |
| DB-08 | Only password hashes are stored |
| DB-09 | The whole database has no overlapping appointments, and every history ends with the current status |
| DB-10 | The backend cannot delete tables |

## 5. User workflows

Four people use the application at the same time, each with their own login: an administrator, a staff member, an online customer and a caller.

| ID | Workflow | Main steps |
|---|---|---|
| FLOW-1 | Prepare the salon | The administrator adds a category, a staff member with working hours, and a service. A visitor sees it |
| FLOW-2 | Register and book | An empty form is refused. The customer registers and books. The status is Pending |
| FLOW-3 | Confirm | The staff member confirms in the schedule. The customer sees Confirmed |
| FLOW-4 | Move | The customer moves the appointment. It is Pending again, and the staff member sees the new time |
| FLOW-5 | Cancel | The customer cancels with a reason. The time is offered again. The administrator sees the reason |
| FLOW-6 | From phone to online | The administrator books for a caller. The caller registers, and the administrator connects the records |
| FLOW-7 | Only own pages | Other pages and requests are refused. After logging out, a login is needed |
| FLOW-8 | Hide and leave | A service is hidden. A staff member can leave only when no appointments are coming |

## 6. Do the tests find real mistakes?

Seven mistakes were put into a copy of the application, one at a time.

| Mistake | Found by |
|---|---|
| A cancelled time stays blocked | MOD-06 |
| Time off is ignored | MOD-04 |
| Everybody can open every appointment | ROLE-07 |
| Customers can see the customer list | ROLE-02 |
| Logging out does not end the login | AUTH-05 |
| The history is not written | DB-03 |
| Changes are not undone after an error | DB-06 |

The last mistake was not found at first. DB-06 tested only errors in the SQL, and PostgreSQL undoes those itself. The test now also checks errors in the application.

## 7. Limits

- The workflows test Google Chrome or Edge. Other browsers were not tested.
- Phones were checked by looking at each page in a narrow window, not on a real phone.
- An administrator must check that two records are the same person before connecting them. It cannot be undone.
- There is still no "forgot password", because the application sends no emails.

Claude, an AI assistant, wrote the code and the tests. Run both files yourself, and submit your own results.
