// Builds the Express application. A request passes through these steps from top to bottom.
// One server answers the API and sends the finished React pages.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import routes from './routes/index.js';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { sameOrigin } from './middleware/sameOrigin.js';

const pages = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');

// The browser loads and runs only files from this application, and no other website can show it in a frame
const PAGE_POLICY = ["default-src 'self'", "img-src 'self' data:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('Content-Security-Policy', PAGE_POLICY);
  // Browsers then use only https for this site, for one year
  if (env.cookieSecure) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});

app.use('/api', requestLogger, (req, res, next) => {
  res.set('Cache-Control', 'no-store'); // browsers must not keep private data
  res.set('Content-Security-Policy', "default-src 'none'"); // nothing in an API reply may run
  next();
}, sameOrigin, express.json({ limit: '20kb' }), routes, notFound);

// The names of these files change with their contents, so browsers can keep them
app.use('/assets', express.static(path.join(pages, 'assets'), { immutable: true, maxAge: '1y' }));
app.use(express.static(pages));
app.use(notFound);
app.use(errorHandler);

export default app;
