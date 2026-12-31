// Prints one line for each request, for example: POST /api/appointments 201 12ms
// The part after "?" is left out, because searches can contain names and emails.
export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - start}ms`));
  next();
}
