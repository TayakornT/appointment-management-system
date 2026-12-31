// Turns rows into a CSV file that Excel, Numbers and Google Sheets can open.
const cell = (value) => {
  let text = String(value ?? '');
  // A spreadsheet would run a text that starts like a formula. Numbers are not changed.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

// The first character tells Excel that the text is UTF-8, which Thai names need
export const toCsv = (rows) => `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
