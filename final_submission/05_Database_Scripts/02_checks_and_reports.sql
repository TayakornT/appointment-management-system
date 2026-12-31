-- Useful queries. They only read, and change nothing.

-- 1. Double bookings: must be 0
SELECT COUNT(*) AS double_bookings
FROM appointments a
JOIN appointments b ON a.staff_id = b.staff_id AND a.appointment_id < b.appointment_id AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at
WHERE a.status IN ('pending', 'confirmed', 'completed') AND b.status IN ('pending', 'confirmed', 'completed');

-- 2. Appointments with a status that differs from the end of their history: must be 0
SELECT COUNT(*) AS wrong_histories
FROM appointments a
WHERE a.status IS DISTINCT FROM (
  SELECT new_status FROM status_history h WHERE h.appointment_id = a.appointment_id ORDER BY history_id DESC LIMIT 1
);

-- 3. Passwords that are not hashed: must be 0
SELECT COUNT(*) AS plain_passwords FROM users WHERE password_hash NOT LIKE 'scrypt$%';

-- 4. Appointments by status
SELECT status, COUNT(*) AS appointments FROM appointments GROUP BY status ORDER BY appointments DESC;

-- 5. Value of completed appointments for each service
SELECT s.service_name, COUNT(*) AS appointments, SUM(a.price) AS baht
FROM appointments a
JOIN services s ON s.service_id = a.service_id
WHERE a.status = 'completed'
GROUP BY s.service_name
ORDER BY baht DESC;

-- 6. The next 10 appointments, in Thailand time
SELECT a.booking_number, to_char(a.starts_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI') AS start, c.full_name AS customer, s.service_name, t.full_name AS staff, a.status
FROM appointments a
JOIN customers c ON c.customer_id = a.customer_id
JOIN services s ON s.service_id = a.service_id
JOIN staff t ON t.staff_id = a.staff_id
WHERE a.starts_at > now() AND a.status IN ('pending', 'confirmed')
ORDER BY a.starts_at
LIMIT 10;
