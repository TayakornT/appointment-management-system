# Appointment Management System

**Phase 3: Application development**

The application follows `PHASE_1_REQUIREMENTS.md` and `PHASE_2_DESIGN.md`. All 31 functional requirements are built.

## 1. Run it on a Mac

You need Docker Desktop and Node.js 20.19, 22.13, 24 or later.

1. Double-click `start_app.command`. The first start downloads packages and takes a few minutes.
2. The browser opens http://127.0.0.1:4002.
3. Log in with an account from `demo_accounts.txt`. There is one for each role, with random passwords that exist only on your computer.

The first start also creates made-up services, customers and about 500 appointments, so that the lists and charts have data. Press Control+C in the window to stop. Your data is kept.

## 2. What was built

| Task | Where | Contents |
|---|---|---|
| Frontend | `frontend/src` | 14 pages in React, for phones and computers |
| Backend APIs | `backend/src` | REST API with Node.js and Express |
| Database tables | `backend/database/migrations/001_tables.sql` | 11 tables, created automatically at the first start |
| CRUD operations | Table below | Customers, services, categories, staff and appointments |
| Business logic | `backend/src/rules`, `backend/src/services` | Rules BR-01 to BR-09. Phase 5 added BR-10 and BR-11 |

### CRUD operations

| Record | Create | Read | Update | Delete |
|---|---|---|---|---|
| Customers | Registration, or **New customer** | List with search and pages | Edit form | Only without appointments |
| Services | **New service** | List with search, public price list | Edit form, hide from customers | Only without appointments |
| Categories | **New category** | List | Edit form | Only without services |
| Staff | **New staff member** | List with search | Edit form, working hours, time off | Only without appointments |
| Appointments | **Book**, or **New appointment** | Lists, schedule, search and filters | Move, change status | Administrator, for mistakes |

### Business logic

| Rule | What the application does | File in `backend/src` |
|---|---|---|
| BR-01 No double bookings | Checks the free time again just before saving. The database refuses overlaps too | `services/appointments.service.js`, `001_tables.sql` |
| BR-02, BR-04 Free times | Calculates starts every 15 minutes from working hours, time off and appointments | `rules/freeTimes.js` |
| BR-03 Right staff | Offers only staff members who can perform the service | `services/scheduling.service.js` |
| BR-05 When to book | Customers: from 2 hours to 60 days ahead | `rules/booking.js` |
| BR-06 When to change | Customers: until 24 hours before the start | `rules/booking.js` |
| BR-07 Price and length | Saved with the appointment | `services/appointments.service.js` |
| BR-08 Records in use | Cannot be deleted. They can be hidden or made not active | `001_tables.sql` |
| BR-09 Thailand time | All dates and times are UTC+7, wherever the server is | `rules/time.js` |
| Status changes | One function decides who may do what, and when | `rules/booking.js` |

The backend also tells the page which buttons to show for each appointment. The page and the server can therefore never disagree about the rules.

## 3. How the code is organized

| Folder | Job |
|---|---|
| `backend/src/routes` | All addresses, and the roles that may use them |
| `backend/src/middleware` | Login, permissions, input checks and error messages |
| `backend/src/controllers` | Read the request and choose the answer |
| `backend/src/rules` | Business rules without a database, so they are easy to test |
| `backend/src/services` | The modules of the design, with their SQL |
| `frontend/src/components` | The pages and their parts |
| `frontend/src/api.js` | Sends every request to the backend |

A request travels: route > permission and input check > controller > service with the business rules > database, and back.

## 4. Try the main features

| Role | Steps | Result |
|---|---|---|
| Customer | **Book** > choose a service, day and time > **Book appointment** | A booking number and the status Pending |
| Staff | **Schedule** > click a dashed appointment > **Confirm** | The customer sees Confirmed |
| Customer | **My appointments** > **Move** | Only free times are offered, and the status is Pending again |
| Administrator | **Appointments** > search for a name > click it > **History** | Who changed the status, and when |
| Administrator | **Staff** > click a name > add time off over an appointment | Refused, with the list of appointments to move first |
| Administrator | **Services** > change a price | Old appointments keep the old price |
| Administrator | **Dashboard** > change the period > **Download CSV** | All numbers and charts follow the period |

Use a private browser window for the second role, so that both can be logged in at the same time.

## 5. Tests in this phase

`test_backend.command` runs 23 tests of the rules and the API with the real database, and saves `test_results.txt`. One of them sends ten bookings for the same time at the same moment, and only one succeeds. The tests delete their own data.

During development, Claude also used the finished pages in a real browser: registration, booking, confirming, moving, cancelling, and creating and deleting each kind of record.

## 6. Security

- Passwords are stored only as salted scrypt hashes.
- The login cookie cannot be read by scripts or used by other websites.
- The backend checks the login, role and input of every request. Customers and staff members can reach only their own appointments.
- The backend uses a database account that cannot change or delete tables.
- `backend/.env` and `demo_accounts.txt` contain passwords. Never submit or share them.

## 7. Changes from the design

- `users.is_active` was removed. `customers` and `staff` already have it, and two copies could disagree.
- Administrators got a separate Categories page.
- Everybody can change their own password.
- The API got `/schedule` and `/me/password`. Working hours are saved for a whole week at once.

`PHASE_2_DESIGN.md` and the ERD were updated.

## 8. Not included yet

- The application runs only on this computer. A public address follows in the deployment phase.
- There is no "forgot password" and no email confirmation, because the system sends no emails (Phase 1, section 9).
- A customer who first booked by phone and later registers gets a second customer record. Phase 4 connects the two.
- A customer can book two appointments at the same time with different staff members. Phase 5 fixed this.

Claude, an AI assistant, wrote the code with the student's requirements. Try the features yourself before you present them.
