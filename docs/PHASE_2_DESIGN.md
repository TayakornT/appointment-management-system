# Appointment Management System

**Phase 2: System design**

This design follows the requirements in `PHASE_1_REQUIREMENTS.md`. IDs such as FR-12 and BR-01 refer to that document.

## 1. System architecture

![Architecture diagram](diagrams/architecture.png)

The application has three layers: a React frontend in the browser, an Express backend, and a PostgreSQL database.

**What happens with one request**

1. The browser sends a request to the backend over https, together with the login cookie.
2. The backend checks the login, the role and the input. A request that is not allowed stops here.
3. The controller for that address calls the business rules and the right module.
4. The module reads or changes the database.
5. The backend answers with JSON, and React updates the page.

**Design decisions**

| Decision | Reason |
|---|---|
| One server sends the pages and answers the API | One public address, simple login cookies, and only one program to deploy |
| The database accepts connections only from the backend | Nobody can reach it from the internet (NFR-05) |
| Passwords and keys are settings on the server | They are never in the frontend or in the submitted files (NFR-05) |
| Business rules run on the backend | Users can change what runs in their own browser, but not on the server (NFR-02) |
| The database also blocks double bookings | Two customers can book at the same moment, after both saw the time as free (FR-17) |
| Times are saved with their time zone | The hosting server may be in another country. Pages always show Thailand time (BR-09) |

The hosting service is chosen in the deployment phase. It must offer Node.js, PostgreSQL and https.

## 2. Database ERD

![Entity relationship diagram](diagrams/erd.png)

**How to read it:** PK is the primary key, FK is a foreign key, and U means that a value can be used only once. Two short lines mean exactly one. A circle with a line means zero or one. A circle with three lines means zero or more.

| Table | Contains |
|---|---|
| `users` | Login details and role of everyone with an account |
| `sessions` | Current logins. Only a hash of the login code is stored |
| `customers` | Names and phone numbers of customers, with or without an account |
| `staff` | Names of staff members and administrators |
| `service_categories` | Groups of services, such as Hair and Nails |
| `services` | Name, length and price of each service |
| `staff_services` | Which staff member can perform which service |
| `working_hours` | Weekly working hours. A day can have two rows, for example with a lunch break between them |
| `time_off` | Holidays and other time off |
| `appointments` | Every appointment, with its customer, staff member, service, time, price and status |
| `status_history` | Every status change: who, when and why |

**Relationships**

| Relationship | Type | Meaning |
|---|---|---|
| `users` to `customers` | One to zero or one | A customer who books by phone does not need an account |
| `users` to `staff` | One to zero or one | Every staff member has an account |
| `users` to `sessions` | One to many | A person can be logged in on several devices |
| `service_categories` to `services` | One to many | Each service is in one category |
| `staff` to `services` | Many to many, through `staff_services` | A staff member performs several services, and a service has several staff members |
| `staff` to `working_hours` and `time_off` | One to many | Each staff member has their own times |
| `customers`, `staff` and `services` to `appointments` | One to many | Each appointment has exactly one of each |
| `appointments` to `status_history` | One to many | The history is deleted together with an appointment entered by mistake |
| `users` to `status_history` | Zero or one to many | The history stays when the account of the person is deleted |

**Rules inside the database**

| Rule | How the database protects it |
|---|---|
| No double bookings (BR-01) | A constraint refuses overlapping Pending, Confirmed and Completed appointments of one staff member |
| Old appointments keep their price and length (BR-07) | `price`, `starts_at` and `ends_at` are saved in the appointment |
| Records in use cannot be deleted (BR-08) | Foreign keys refuse it. `is_active` hides the record instead |
| Only valid values | Checks for role, status, price, service length and time order |

The tables were created in a test PostgreSQL database to check the design. An overlapping booking was refused, a booking directly after another one was accepted, a cancelled time was free again, and a service in use could not be deleted.

## 3. Application modules

| Module | Job | Main tables | Requirements |
|---|---|---|---|
| Accounts and access | Registration, login, logout, own profile, role checks | `users`, `sessions` | FR-01 to FR-04 |
| Customers | Customer records, with or without an account | `customers` | FR-05 |
| Staff | Staff accounts and roles | `staff`, `users` | FR-06 |
| Services | Services, categories, and who performs them | `services`, `service_categories`, `staff_services` | FR-07 to FR-09 |
| Scheduling | Working hours, time off, free times and schedules | `working_hours`, `time_off` | FR-10 to FR-14 |
| Booking | Book, move, cancel, search and delete appointments | `appointments` | FR-15 to FR-21, FR-26 to FR-28 |
| Booking status | Allowed status changes and their history | `appointments`, `status_history` | FR-22 to FR-25 |
| Reports | Dashboard, charts and CSV export | Reads `appointments` | FR-29 to FR-31 |

**How the modules work together**

| Module | Uses | For |
|---|---|---|
| Every module | Accounts and access | Knowing who sends the request |
| Scheduling | Services, Staff | The length of a service and who can perform it |
| Booking | Scheduling, Customers | Checking the free time again just before saving |
| Booking | Booking status | The first status, moving and cancelling |
| Reports | Booking | Counting appointments |

**How free times are calculated (FR-12)**

1. Take the working hours of the staff member on that day.
2. Remove time off, and all Pending, Confirmed and Completed appointments.
3. In the time that is left, list a start every 15 minutes where the whole service fits.
4. For customers, remove starts that are less than 2 hours or more than 60 days ahead.

Example: Ploy works from 10:00 to 19:00 and is busy from 10:00 to 12:00, 13:00 to 13:45 and 16:00 to 17:00. A 45-minute haircut can start at 12:00, 12:15, every 15 minutes from 13:45 to 15:15, and every 15 minutes from 17:00 to 18:15.

**Main API addresses**

| Address under `/api` | Methods | Who |
|---|---|---|
| `/auth/register`, `/auth/login`, `/auth/logout` | POST | Everyone |
| `/me`, `/me/password` | GET, PUT | Everyone logged in, for their own profile and password |
| `/services` | GET | Everyone |
| `/services`, `/categories`, `/customers`, `/staff` | GET, POST, PUT, DELETE | Administrator |
| `/customers/:id/connect` | POST | Administrator |
| `/staff/:id/working-hours` | GET, PUT | Administrator. Staff can read their own |
| `/staff/:id/time-off` | GET, POST, DELETE | Administrator. Staff can read their own |
| `/schedule` | GET | Staff: own. Administrator: all |
| `/free-times` | GET | Customer, administrator |
| `/appointments` | GET, POST | Customers: own. Staff: read assigned. Administrator: all |
| `/appointments/:id/time` | PUT | Customer for own, administrator |
| `/appointments/:id/status` | PUT | All roles, with the limits in Phase 1, section 5 |
| `/appointments/:id` | GET, DELETE | Read: as above. Delete: administrator |
| `/reports/dashboard`, `/reports/appointments.csv` | GET | Administrator. Staff: dashboard with own numbers |

## 4. User interfaces

The design uses the made-up name Salon Chaba. Chaba is the Thai name of the hibiscus, which gives the leaf green and flower pink. Pink marks the most important action and the current time, so it is easy to find. The font Anuphan has both Thai and Latin letters.

**Main idea:** time is drawn to scale. A 90-minute appointment is twice as long as a 45-minute one, on the booking page and in the schedule, so free time is visible at once.

Open `docs/screens-html/index.html` in a browser to click through the screens. The data is made up, and the buttons do not work yet.

### Pages

| Role | Pages | Designed here |
|---|---|---|
| Visitor | Services, Register, Log in | |
| Customer | Book, My appointments, Profile | Book, My appointments |
| Staff | Schedule, My numbers, Profile | Schedule |
| Administrator | Dashboard, Schedule, Appointments, Customers, Services, Categories, Staff, Profile | Dashboard, Appointments, Services |

Customers and Staff use the same layout as Services: a list with search, and a form.

### Book an appointment (US-02, US-03)

The customer chooses a service, a day and a time. Other customers' appointments are shown only as "Not available". The summary shows the price and the last moment to cancel before the customer books.

![Booking page on a computer](screens/book-computer.png)

### My appointments (US-04, US-05)

Each appointment shows its status. Within 24 hours of the start, the buttons are replaced by the phone number of the salon.

![My appointments on a computer](screens/my-appointments-computer.png)

### Staff schedule (US-06 to US-08)

The staff member sees the week and the current time. Pending appointments have a dashed border. The panel shows only the actions that are allowed now: this appointment has started, so it can be completed or marked as a no-show.

![Schedule on a computer](screens/schedule-computer.png)

### Appointments (US-11, US-12)

The administrator can combine a search with four filters. The page shows the number of results.

![Appointments on a computer](screens/appointments-computer.png)

### Services (US-09)

The list and the form are side by side. The form explains why a service with appointments cannot be deleted.

![Services on a computer](screens/services-computer.png)

### Dashboard (US-13)

The first line shows what needs attention today. The period applies to every number and chart below it.

![Dashboard on a computer](screens/dashboard-computer.png)

### On a phone

<div class="phones"><img src="screens/book-phone.png" alt="Booking page on a phone"><img src="screens/my-appointments-phone.png" alt="My appointments on a phone"><img src="screens/schedule-phone.png" alt="Schedule on a phone"></div>
<div class="phones"><img src="screens/appointments-phone.png" alt="Appointments on a phone"><img src="screens/services-phone.png" alt="Services on a phone"><img src="screens/dashboard-phone.png" alt="Dashboard on a phone"></div>

On a phone, the schedule shows one day, tables become short cards, and forms use one column.

### Rules for every page

- Every status has a word and a symbol, never only a color.
- Buttons and fields are at least 44 pixels high, so they are easy to tap.
- A field with a mistake shows its message beside the field, and what was typed stays.
- Empty lists say what to do next, for example "No appointments yet. Book your first one."
- Cancelling and deleting ask for confirmation first.

## 5. Check against the task

| Task | Section |
|---|---|
| Create a system architecture diagram | 1 |
| Design the database ERD | 2 |
| Identify application modules | 3 |
| Design important user interfaces | 4 |

Claude, an AI assistant, helped to write this design. Check that it still fits the answers from the Phase 1 interview before development starts.
