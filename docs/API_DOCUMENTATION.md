# API documentation

**Base address:** `https://salon-chaba.onrender.com/api`. On your own computer: `http://127.0.0.1:4002/api`

All requests and answers use JSON. There are 43 addresses, and all of them are tested (API-01 to API-10).

## Login

The API uses a login cookie, not a token in the address. `POST /auth/login` sets the cookie `salon_session` for 8 hours. Browsers send it by themselves. In Postman, log in first, and Postman keeps the cookie.

| Role | Can reach |
|---|---|
| Visitor | Services, registration and login |
| Customer | Only own appointments |
| Staff | Only own schedule, appointments and numbers |
| Administrator | Everything |

## Status codes

| Code | Meaning |
|---|---|
| 200, 201, 204 | Success, created, deleted (no content) |
| 400 | Wrong input. `fields` has a message for each wrong field |
| 401 | Not logged in, or wrong password |
| 403 | Logged in, but not allowed |
| 404 | Does not exist, or belongs to somebody else |
| 409 | Conflict, such as a time that is no longer free |
| 413 | More than 20 KB |
| 429 | Too many logins. Wait |
| 500, 503 | Server error, or the database is not available |

## Accounts

| Method | Address | Who | Body |
|---|---|---|---|
| POST | `/auth/register` | Everyone | `full_name`, `email`, `phone`, `password` |
| POST | `/auth/login` | Everyone | `email`, `password` |
| POST | `/auth/logout` | Everyone | |
| GET | `/me` | Everyone | Answer: `user`, or `null` for a visitor |
| PUT | `/me` | Logged in | `full_name`, `phone` |
| PUT | `/me/password` | Logged in | `current_password`, `password` |

`POST /auth/register` answers with 201:

```
{
  "user": {
    "user_id": 8,
    "email": "mali@example.com",
    "role": "customer",
    "customer_id": 29,
    "staff_id": null,
    "full_name": "Mali Srisuk",
    "phone": "081 555 0101",
    "is_active": true
  }
}
```

## Services and categories

| Method | Address | Who | Body |
|---|---|---|---|
| GET | `/services` | Everyone | Options: `search`, `category_id`. Hidden services only for administrators |
| GET | `/services/:id` | Administrator | |
| POST | `/services` | Administrator | `service_name`, `category_id`, `length_minutes`, `price`, `is_active`, optional `description`, `staff_ids` |
| PUT | `/services/:id` | Administrator | The same fields |
| DELETE | `/services/:id` | Administrator | 409 when it has appointments |
| GET, POST | `/categories` | Administrator | `category_name` |
| GET, PUT, DELETE | `/categories/:id` | Administrator | `category_name` |

`GET /services` answers with a list. One entry:

```
{
  "service_id": 2,
  "service_name": "Blow-dry",
  "description": "Wash and styling.",
  "length_minutes": 30,
  "price": 250,
  "is_active": true,
  "category_id": 1,
  "category_name": "Hair",
  "staff": [
    {
      "staff_id": 3,
      "full_name": "Nan"
    },
    {
      "staff_id": 2,
      "full_name": "Ploy"
    }
  ],
  "in_use": true
}
```

A wrong form answers with 400:

```
{
  "error": "Some fields need attention",
  "fields": {
    "length_minutes": "Use steps of 15 minutes",
    "price": "Enter a price from 0 to 999,999"
  }
}
```

## Booking

| Method | Address | Who | Options or body |
|---|---|---|---|
| GET | `/free-times` | Customer, administrator | `date`, and `service_id` or `appointment_id` (to move it) |
| GET | `/appointments` | Logged in | Options below |
| POST | `/appointments` | Customer, administrator | `service_id`, `date`, `start`, optional `staff_id`, `price`. Administrator: also `customer_id` |
| GET | `/appointments/:id` | Owner of the appointment | Staff and administrators also get `history` |
| PUT | `/appointments/:id/time` | Customer, administrator | `date`, `start`, optional `staff_id` |
| PUT | `/appointments/:id/status` | Logged in | `status`, optional `reason` |
| DELETE | `/appointments/:id` | Administrator | Only for mistakes |

Options of `GET /appointments`: `search`, `from`, `to`, `status` (several with commas), `service_id`, `staff_id`, `customer_id`, `when` (`coming` or `past`), `order` (`newest`, `time` or `latest`), `page` and `size` (at most 100).

Status values: `pending`, `confirmed`, `completed`, `cancelled`, `no_show`.

`GET /free-times?service_id=1&date=2027-01-21` (shortened):

```
{
  "date": "2027-01-21",
  "staff": [
    {
      "staff_id": 2,
      "full_name": "Ploy",
      "working": [
        {
          "start": "10:00",
          "end": "19:00"
        }
      ],
      "busy": [],
      "times": [
        "10:00",
        "10:15",
        "10:30",
        "10:45",
        "..."
      ]
    }
  ]
}
```

`POST /appointments` with this body:

```
{
  "service_id": 1,
  "staff_id": 2,
  "date": "2027-01-21",
  "start": "10:00",
  "price": 350
}
```

answers with 201. `actions` says what this user may do next:

```
{
  "appointment_id": 511,
  "booking_number": "A-1511",
  "status": "pending",
  "price": 350,
  "starts_at": "2027-01-21T03:00:00.000Z",
  "created_at": "2026-12-31T13:01:14.382Z",
  "date": "2027-01-21",
  "start": "10:00",
  "end": "10:45",
  "length_minutes": 45,
  "customer_id": 29,
  "customer_name": "Mali Srisuk",
  "customer_phone": "081 555 0101",
  "staff_id": 2,
  "staff_name": "Ploy",
  "service_id": 1,
  "service_name": "Haircut",
  "actions": [
    "move",
    "cancelled"
  ]
}
```

The same request again answers with 409:

```
{
  "error": "You already have an appointment at this time. Choose another time."
}
```

## Schedule and staff

| Method | Address | Who | Options or body |
|---|---|---|---|
| GET | `/schedule` | Staff (own), administrator | `from`, `to` (at most 7 days), `staff_id` |
| GET | `/staff` | Administrator | `search` |
| POST | `/staff` | Administrator | `full_name`, `email`, `password`, `role`, `is_active`, optional `phone`, `service_ids` |
| GET, PUT, DELETE | `/staff/:id` | Administrator | The same fields. An empty `password` keeps the old one |
| GET | `/staff/:id/working-hours` | Own, administrator | |
| PUT | `/staff/:id/working-hours` | Administrator | `hours`: list of `weekday` (1 is Monday), `start`, `end` |
| GET | `/staff/:id/time-off` | Own, administrator | |
| POST | `/staff/:id/time-off` | Administrator | `start_date`, `start_time`, `end_date`, `end_time`, optional `reason` |
| DELETE | `/staff/:id/time-off/:timeOffId` | Administrator | |

## Customers

| Method | Address | Who | Options or body |
|---|---|---|---|
| GET | `/customers` | Administrator | `search`, `page`, `size` |
| POST | `/customers` | Administrator | `full_name`, `phone` |
| GET, PUT, DELETE | `/customers/:id` | Administrator | `full_name`, `phone`, `is_active` |
| POST | `/customers/:id/connect` | Administrator | `customer_id` of the online account |

## Reports and health

| Method | Address | Who | Options |
|---|---|---|---|
| GET | `/reports/dashboard` | Staff (own), administrator | `from`, `to` (at most 366 days) |
| GET | `/reports/appointments.csv` | Administrator | `from`, `to` |
| GET | `/health` | Everyone | |

`GET /reports/dashboard?from=2026-12-30&to=2026-12-31` (shortened):

```
{
  "from": "2026-12-30",
  "to": "2026-12-31",
  "today": 13,
  "waiting": 21,
  "total": 26,
  "completed_value": 11450,
  "by_status": {
    "pending": 0,
    "confirmed": 0,
    "completed": 21,
    "cancelled": 4,
    "no_show": 1
  },
  "by_day": [
    {
      "date": "2026-12-30",
      "count": 12
    },
    "..."
  ],
  "by_service": [
    {
      "name": "Blow-dry",
      "count": 9
    },
    "..."
  ],
  "by_staff": [
    {
      "name": "Nan",
      "count": 11
    },
    "..."
  ]
}
```
