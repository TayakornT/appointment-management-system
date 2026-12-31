# Appointment Management System

**Phase 1: Requirement analysis**

This system is planned for a small hair and beauty salon with several staff members. The same requirements fit other businesses that work by appointment, such as a clinic, a repair shop or a tutoring center.

## 1. The problem

**Problem statement:** Small salons often take bookings by phone, chat and in a paper book. Customers cannot see which times are free, staff cannot see changes at once, and the owner has no clear numbers about the business.

| Cause | Effect |
|---|---|
| Bookings arrive in several places and are copied by hand | Two customers can be booked with the same person at the same time |
| Only the salon can see the free times | Customers must call or send messages and wait for an answer |
| The length of each service is estimated by hand | Appointments overlap, or time stays empty |
| Cancellations are written in one place only | Staff wait for customers who are not coming |
| There is no shared record of past appointments | The owner cannot see the busiest hours, the most popular services or how often customers do not come |

**Goal:** One web application where customers book free times themselves, staff see their current schedule, and the owner manages services and sees reports.

**How we know that it works:**

- Two active appointments can never overlap for the same staff member.
- A customer can book without calling the salon.
- A changed or cancelled appointment is in the staff schedule the next time the page loads.
- The owner can see appointments by status, service and staff member for any period.

## 2. Target users

| User | Situation | What they need |
|---|---|---|
| Customers | Often use a phone, and book outside opening hours | Free times, prices, a quick booking, and an easy way to change or cancel |
| Staff members, such as hairdressers | Busy with customers, with little time at a computer | A clear list of today's appointments, and one tap to update a status |
| Salon owner or manager | Responsible for services, staff and results | Control of services and working hours, bookings for customers who call, and reports |

## 3. User roles

A visitor who is not logged in can only see the services, register and log in. Every other action needs one of three roles.

| Action | Customer | Staff | Administrator |
|---|---|---|---|
| View active services and prices | Yes | Yes | Yes |
| Create, change and delete services | No | No | Yes |
| View and change own profile | Yes | Yes | Yes |
| Manage customers | No | View customers of own appointments | Yes |
| Manage staff accounts and roles | No | No | Yes |
| Set working hours and time off | No | View own | Yes |
| View free times | Yes | Yes | Yes |
| Book an appointment | For themselves | No | For any customer |
| View appointments | Own | Assigned to them | All |
| Move an appointment to another time | Own | No | All |
| Cancel an appointment | Own | Assigned to them | All |
| Confirm, complete or mark as no-show | No | Assigned to them | All |
| Dashboard and reports | No | Own numbers | All |

- New accounts made on the registration page are always customers. Only an administrator can give another role.
- The backend checks every permission. Hiding a button is not enough.

## 4. Functional requirements

**Must** means that the project is not complete without it. **Should** means that it is important, but comes after every Must.

### Accounts and customer registration

| ID | The system shall... | Priority |
|---|---|---|
| FR-01 | let a visitor register as a customer with a name, email, phone number and password | Must |
| FR-02 | refuse an email that already has an account | Must |
| FR-03 | let users log in and log out | Must |
| FR-04 | let users view and change their own name and phone number | Must |
| FR-05 | let administrators create, view, change and delete customers, including customers without an online account | Must |
| FR-06 | let administrators create, view, change and delete staff accounts | Must |

### Service management

| ID | The system shall... | Priority |
|---|---|---|
| FR-07 | let administrators create, view, change and delete services with a name, category, description, length in minutes and price | Must |
| FR-08 | let administrators choose which staff members can perform each service | Must |
| FR-09 | let administrators hide a service from new bookings and keep its past appointments | Must |

### Scheduling

| ID | The system shall... | Priority |
|---|---|---|
| FR-10 | let administrators set the weekly working hours of each staff member | Must |
| FR-11 | let administrators add time off for a staff member | Must |
| FR-12 | calculate free times from the working hours, time off, existing appointments and length of the service | Must |
| FR-13 | show staff members their own schedule by day and by week | Must |
| FR-14 | show administrators the schedule of all staff members | Must |

### Appointment booking

| ID | The system shall... | Priority |
|---|---|---|
| FR-15 | let customers book by choosing a service, a staff member, a date and a free time | Must |
| FR-16 | let administrators book for a customer who calls or walks in | Must |
| FR-17 | refuse a booking that overlaps another active appointment, even when two customers book at the same moment | Must |
| FR-18 | let customers and administrators move an appointment to another free time | Must |
| FR-19 | let customers, staff members and administrators cancel an appointment, with an optional reason | Must |
| FR-20 | let administrators delete an appointment that was entered by mistake | Must |
| FR-21 | let customers choose "any available staff member" | Should |

### Booking status

| ID | The system shall... | Priority |
|---|---|---|
| FR-22 | give every appointment one status: Pending, Confirmed, Completed, Cancelled or No-show | Must |
| FR-23 | allow only the status changes listed in section 5 | Must |
| FR-24 | record who changed a status and when | Must |
| FR-25 | show customers the current status of their appointments | Must |

### Search and reports

| ID | The system shall... | Priority |
|---|---|---|
| FR-26 | search appointments by customer name, phone number or booking number, and services by name | Must |
| FR-27 | filter appointments by date, status, service and staff member, and services by category | Must |
| FR-28 | show long lists in pages | Must |
| FR-29 | show a dashboard with today's appointments, the number in each status, and the value of completed appointments | Must |
| FR-30 | show charts of appointments over time, by service and by staff member | Must |
| FR-31 | create an appointment report for a chosen period and export it as a CSV file | Should |

## 5. Business rules

| ID | Rule |
|---|---|
| BR-01 | A staff member can have only one active appointment at a time. Pending, Confirmed and Completed appointments use the time. Cancelled and No-show appointments do not |
| BR-02 | An appointment must fit completely inside the working hours, and outside time off |
| BR-03 | Only staff members who can perform the service can be chosen |
| BR-04 | The end time is the start time plus the length of the service. Start times are every 15 minutes |
| BR-05 | Customers can book from 2 hours to 60 days ahead |
| BR-06 | Customers can move or cancel until 24 hours before the start. After that they must call the salon |
| BR-07 | The price and length are saved with the appointment, so later changes to the service do not change old appointments |
| BR-08 | A service, customer or staff member with appointments cannot be deleted, only made inactive |
| BR-09 | All times are in Thailand time (UTC+7), and prices are in baht |
| BR-10 | A customer cannot book two appointments online that overlap. Added in Phase 5 |
| BR-11 | A customer can have at most 5 upcoming appointments online. The salon can book more. Added in Phase 5 |

**Allowed status changes**

| From | To | Who | When |
|---|---|---|---|
| New booking | Pending | Customer | When booking online |
| New booking | Confirmed | Administrator | When booking for a customer |
| Pending | Confirmed | Staff, administrator | Before the start time |
| Pending or Confirmed | Cancelled | Customer, staff, administrator | Before the start time. Customers must follow BR-06 |
| Confirmed | Completed | Staff, administrator | After the start time |
| Confirmed | No-show | Staff, administrator | After the start time |

Completed, Cancelled and No-show are final. When a customer moves a Confirmed appointment, it becomes Pending again. A Pending appointment that nobody answered before its start time can still be cancelled by an administrator.

## 6. User stories

### Customer

**US-01: Register.** As a visitor, I want to create an account, so that I can book online.

- With correct details, my account is created as a customer and I am logged in.
- With an email that is already used, I see a message and no second account is created.

**US-02: Compare services.** As a customer, I want to see each service with its length and price, so that I can choose the right one.

- I see only active services.
- I can search by name and filter by category.

**US-03: Book.** As a customer, I want to see only free times, so that I can book without calling.

- After I choose a service, staff member and date, I see only times where the whole service fits.
- After I book, I see a booking number and the status Pending.
- If somebody else took the time a moment earlier, I see a message and can choose another time.

**US-04: Follow my appointments.** As a customer, I want to see my appointments and their status, so that I know if they are confirmed.

- I see future and past appointments separately.
- I can never open another customer's appointment.

**US-05: Move or cancel.** As a customer, I want to move or cancel an appointment, so that I do not have to call when my plans change.

- Until 24 hours before the start, I can move it to another free time or cancel it.
- After that, the system explains that I must call the salon.
- A cancelled time is free for other customers at once.

### Staff

**US-06: See my schedule.** As a staff member, I want to see my appointments by day and week, so that I can prepare.

- Each appointment shows the time, customer, phone number, service and status.
- I see only appointments that are assigned to me.

**US-07: Answer a booking.** As a staff member, I want to confirm or cancel a pending booking, so that the customer knows if it will happen.

- After I confirm it, the customer sees the status Confirmed.
- I cannot confirm an appointment of another staff member.

**US-08: Record the result.** As a staff member, I want to mark an appointment as Completed or No-show, so that the records are correct.

- I can do this only after the start time.
- The system saves my name and the time of the change.

### Administrator

**US-09: Manage services.** As an administrator, I want to add, change and hide services, so that customers see the current list.

- The length must be 15 to 480 minutes in steps of 15, and the price cannot be negative.
- A service that has appointments can be hidden, but not deleted.

**US-10: Plan working hours.** As an administrator, I want to set working hours and time off, so that customers can book only when staff are working.

- A change is used for free times at once.
- If time off overlaps an existing appointment, the system shows which appointments must be moved or cancelled first.

**US-11: Book for a customer.** As an administrator, I want to book for customers who call, so that every appointment is in one system.

- I can find a customer by name or phone number, or add a new one.
- The same rules against overlapping appointments apply.

**US-12: Find an appointment.** As an administrator, I want to search and filter appointments, so that I can answer questions quickly.

- I can use several filters together.
- The page shows the number of results, and long lists are divided into pages.

**US-13: See reports.** As an administrator, I want a dashboard and charts, so that I can plan staff and services.

- I can choose a period, and every number and chart uses it.
- The value of appointments counts only Completed appointments.

**US-14: Control access.** As an administrator, I want to give each person a role, so that private data is protected.

- A changed role works with the person's next request.
- The last administrator cannot be removed.

## 7. Other requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-01 | Frontend | The pages work on a phone (360 px wide), a tablet and a computer |
| NFR-02 | Backend | The frontend uses the data only through REST APIs. Business rules run on the backend |
| NFR-03 | Database | A relational database with at least five related tables |
| NFR-04 | Passwords | Only salted hashes are stored, never the passwords |
| NFR-05 | Security | The backend checks all input and every permission. Database passwords and keys are never in the frontend or in the submitted files |
| NFR-06 | Privacy | Customers' phone numbers and emails are shown only to people who need them |
| NFR-07 | Testing | Every Must requirement has at least one functional or API test |
| NFR-08 | Deployment | The application has a public https address. Only the service list, registration and login are open without an account |
| NFR-09 | Test data | Demonstrations use made-up customers only |

## 8. Check against the project requirements

| Component | Covered by |
|---|---|
| Frontend | NFR-01 |
| Backend | NFR-02, BR-01 to BR-11 |
| Database | NFR-03. Expected main tables: users, customers, services, staff services, working hours, time off, appointments, status history |
| Authentication | FR-01 to FR-03 |
| Authorization | Section 3: customer, staff and administrator |
| CRUD | FR-05 (customers), FR-06 (staff), FR-07 (services), FR-15 to FR-20 (appointments) |
| Search | FR-26 to FR-28 |
| Reporting | FR-29 to FR-31 |
| Security | NFR-04 to NFR-06 |
| Testing | NFR-07 |
| Deployment | NFR-08 |

| Feature | Requirements | User stories |
|---|---|---|
| Customer registration | FR-01 to FR-05 | US-01, US-11 |
| Service management | FR-07 to FR-09 | US-02, US-09 |
| Appointment booking | FR-15 to FR-21 | US-03, US-05, US-11 |
| Scheduling | FR-10 to FR-14 | US-06, US-10 |
| Booking status | FR-22 to FR-25 | US-04, US-07, US-08 |
| Appointment reports | FR-29 to FR-31 | US-13 |

## 9. Not included

Online payment, email or SMS reminders, several branches, and a mobile app are not part of this version.

## 10. Assumptions to check

This analysis was written with the help of an AI assistant and is based on assumptions, not on interviews. Ask at least one salon owner or another business that takes appointments:

1. How do customers book now, and what goes wrong most often?
2. Should an online booking be confirmed by staff, or confirmed automatically?
3. How early must a customer book, and how late may they cancel?
4. Can one staff member serve two customers at the same time, for example while hair color develops?
5. Which numbers would you look at every week?

The answers may change BR-01, BR-05, BR-06 and the status Pending.
