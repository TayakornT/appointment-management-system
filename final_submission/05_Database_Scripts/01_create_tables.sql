-- Creates all tables of the Appointment Management System in an empty PostgreSQL database.
-- The application runs the same script by itself at its first start
-- (backend/database/migrations/001_tables.sql). Made-up data comes from backend/src/setup/sample.js.

-- The 11 tables of the design in docs/PHASE_2_DESIGN.md.
-- btree_gist lets one constraint compare a staff member and a period of time together.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Login details. Names are in customers and staff.
CREATE TABLE users (
  user_id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email          VARCHAR(254) NOT NULL CONSTRAINT uq_users_email UNIQUE CHECK (email = LOWER(email)),
  password_hash  TEXT NOT NULL CHECK (password_hash LIKE 'scrypt$%'), -- never a plain password
  role           VARCHAR(20) NOT NULL CHECK (role IN ('customer', 'staff', 'administrator')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash  CHAR(64) PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions (user_id);

-- A customer who books by phone has no account, so user_id can be empty
CREATE TABLE customers (
  customer_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      INTEGER UNIQUE REFERENCES users ON DELETE SET NULL,
  full_name    VARCHAR(100) NOT NULL CHECK (TRIM(full_name) <> ''),
  phone        VARCHAR(20) NOT NULL,
  is_active    BOOLEAN NOT NULL DEFAULT true
);

-- Staff members and administrators
CREATE TABLE staff (
  staff_id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER NOT NULL UNIQUE REFERENCES users,
  full_name  VARCHAR(100) NOT NULL CHECK (TRIM(full_name) <> ''),
  phone      VARCHAR(20),
  is_active  BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE service_categories (
  category_id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_name  VARCHAR(60) NOT NULL CHECK (TRIM(category_name) <> '')
);
CREATE UNIQUE INDEX uq_categories_name ON service_categories (LOWER(category_name));

CREATE TABLE services (
  service_id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id     INTEGER NOT NULL REFERENCES service_categories,
  service_name    VARCHAR(100) NOT NULL CHECK (TRIM(service_name) <> ''),
  description     TEXT,
  length_minutes  INTEGER NOT NULL CHECK (length_minutes BETWEEN 15 AND 480 AND length_minutes % 15 = 0),
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  is_active       BOOLEAN NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX uq_services_name ON services (LOWER(service_name));

-- Which staff member can perform which service
CREATE TABLE staff_services (
  staff_id    INTEGER REFERENCES staff ON DELETE CASCADE,
  service_id  INTEGER REFERENCES services ON DELETE CASCADE,
  PRIMARY KEY (staff_id, service_id)
);

-- Monday is 1 and Sunday is 7. A lunch break makes two rows for one day.
CREATE TABLE working_hours (
  working_hours_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  staff_id          INTEGER NOT NULL REFERENCES staff ON DELETE CASCADE,
  weekday           SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time        TIME NOT NULL,
  end_time          TIME NOT NULL CHECK (end_time > start_time)
);
CREATE INDEX idx_working_hours_staff ON working_hours (staff_id, weekday);

CREATE TABLE time_off (
  time_off_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  staff_id     INTEGER NOT NULL REFERENCES staff ON DELETE CASCADE,
  starts_at    TIMESTAMPTZ NOT NULL,
  ends_at      TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  reason       VARCHAR(200)
);
CREATE INDEX idx_time_off_staff ON time_off (staff_id, ends_at);

CREATE SEQUENCE booking_numbers START 1001;

-- The price and the end are saved here, so later changes to a service do not change old appointments
CREATE TABLE appointments (
  appointment_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_number  VARCHAR(12) NOT NULL UNIQUE DEFAULT 'A-' || nextval('booking_numbers'),
  customer_id     INTEGER NOT NULL REFERENCES customers,
  staff_id        INTEGER NOT NULL REFERENCES staff,
  service_id      INTEGER NOT NULL REFERENCES services,
  starts_at       TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  status          VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- One staff member can never have two active appointments at the same time
  CONSTRAINT no_double_booking EXCLUDE USING gist (staff_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
    WHERE (status IN ('pending', 'confirmed', 'completed'))
);
CREATE INDEX idx_appointments_start ON appointments (starts_at);
CREATE INDEX idx_appointments_customer ON appointments (customer_id);
CREATE INDEX idx_appointments_service ON appointments (service_id);

-- Every status change: who, when and why
CREATE TABLE status_history (
  history_id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_id  INTEGER NOT NULL REFERENCES appointments ON DELETE CASCADE,
  changed_by      INTEGER REFERENCES users ON DELETE SET NULL,
  old_status      VARCHAR(20),
  new_status      VARCHAR(20) NOT NULL,
  reason          VARCHAR(300),
  changed_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_history_appointment ON status_history (appointment_id);
