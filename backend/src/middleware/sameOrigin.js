// Stops other websites from sending changes with the user's cookie (CSRF).
// Browsers add the Origin header to these requests. Tools such as Postman do not.
import { HttpError } from './httpError.js';

export function sameOrigin(req, res, next) {
  const { origin, host } = req.headers;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || origin === undefined) return next();
  if (!URL.canParse(origin) || new URL(origin).host !== host) throw new HttpError(403, 'This request came from another website');
  next();
}
