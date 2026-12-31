# Project proposal

**Appointment Management System for a small salon**

**Student:** Tayakorn Taekrathok, Intelligent Innovation Engineering, Naresuan University

## Problem

Small salons often take bookings by phone, chat and in a paper book. This causes four problems:

- Two customers can be booked with the same person at the same time.
- Customers cannot see which times are free, so they must call and wait for an answer.
- Staff members do not see changes at once.
- The owner has no clear numbers about services, staff and cancelled appointments.

## Objectives

1. Customers book, move and cancel appointments themselves, and see only free times.
2. The system makes double bookings impossible.
3. Staff members see their current schedule and update the status of each appointment.
4. The owner manages services, staff, working hours and customers in one place.
5. The owner sees reports and charts for any period.
6. The application is public, but private data is protected by accounts and three roles.

## Users

| Role | Main tasks |
|---|---|
| Customer | Register, book, move, cancel, follow the status |
| Staff | See their own schedule, confirm bookings, mark appointments as completed or no-show |
| Administrator | Manage services, staff, working hours, customers and all appointments, and see reports |

## Features

| Required feature | In this project |
|---|---|
| Customer registration | Own accounts, and customers who book by phone |
| Service management | Categories, prices, length, and who performs each service |
| Appointment booking | Free times calculated from working hours, time off and other appointments |
| Scheduling | Weekly schedule drawn to scale, working hours and time off |
| Booking status | Pending, Confirmed, Completed, Cancelled and No-show, with a history |
| Appointment reports | Dashboard, charts and a CSV file |

## Technology

| Part | Technology |
|---|---|
| Frontend | React and Vite |
| Backend | Node.js and Express, REST API |
| Database | PostgreSQL with 11 related tables |
| Hosting | Render (application) and Neon (database), both with free plans |
| Development | Visual Studio Code, GitHub, Docker, and Claude as an AI assistant |

## Phases

| Phase | Result |
|---|---|
| 1. Requirement analysis | 31 functional requirements and 14 user stories |
| 2. System design | Architecture, ERD, modules and screens |
| 3. Development | Working application |
| 4. Integration | Connected modules and tested workflows |
| 5. Testing and security | Test report, 12 bugs fixed, security review |
| 6. Deployment | Public application |
| 7. Presentation | This submission |

## Not included

Online payment, email or SMS reminders, several branches, and a mobile app.
