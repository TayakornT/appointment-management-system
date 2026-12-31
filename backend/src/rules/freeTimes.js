// Calculates the times when a new appointment can start (FR-12, BR-02, BR-04).
// All values are minutes after midnight.
//   working: periods when the staff member works, such as [[600, 1140]]
//   busy: appointments and time off, such as [[600, 720]]
//   length: minutes that the service needs
//   earliest, latest: limits for the start
const STEP = 15;

export function freeTimes({ working, busy, length, earliest = 0, latest = Infinity }) {
  const starts = [];
  for (const [open, close] of working) {
    for (let start = Math.ceil(open / STEP) * STEP; start + length <= close; start += STEP) {
      const free = busy.every(([from, to]) => start + length <= from || start >= to);
      if (free && start >= earliest && start <= latest) starts.push(start);
    }
  }
  return starts;
}
