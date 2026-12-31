// Reads the settings. On this computer they are in backend/.env, and in production the hosting
// service provides them as environment variables. Only the backend can see them.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const folder = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(folder, '../../.env'), quiet: true });

const { env: settings } = process;
const production = settings.NODE_ENV === 'production';

function stop(message) {
  console.error(message);
  process.exit(1);
}

// The owner of the database: one address from the database service, or single settings
function readOwner() {
  if (!settings.DATABASE_URL) {
    return { host: settings.DB_HOST || '127.0.0.1', port: Number(settings.DB_PORT) || 5436, database: settings.DB_NAME, user: settings.DB_USER, password: settings.DB_PASSWORD };
  }
  // The address contains the password, so an error must never print it
  if (!URL.canParse(settings.DATABASE_URL)) stop('DATABASE_URL is not a valid address. It must start with postgresql://');
  const url = new URL(settings.DATABASE_URL);
  return {
    host: url.hostname.replace('-pooler.', '.'), // the lock in migrate.js needs a direct connection
    port: Number(url.port) || 5432,
    database: decodeURIComponent(url.pathname.slice(1)),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  };
}
const owner = readOwner();

const missing = ['database', 'user', 'password'].filter((name) => !owner[name]);
if (!settings.DB_APP_PASSWORD) missing.push('DB_APP_PASSWORD');
if (missing.length) stop(`Missing database settings: ${missing.join(', ')}. See .env.example.`);

const local = ['127.0.0.1', 'localhost'].includes(owner.host);
if (production && settings.COOKIE_SECURE !== 'true') stop('Set COOKIE_SECURE=true in production, so that the login cookie is sent only over https.');

// A database on another computer is reached only through an encrypted connection, and its certificate is checked
const ssl = settings.DB_SSL === 'true' || !local;

export const env = {
  production,
  host: production ? '0.0.0.0' : '127.0.0.1', // on this computer, other devices cannot open the application
  port: Number(settings.PORT) || 4002,
  cookieSecure: settings.COOKIE_SECURE === 'true',
  // The header in which the hosting service puts the network address of the visitor
  addressHeader: settings.CLIENT_ADDRESS_HEADER?.toLowerCase(),
  // Used for every request: may only read and change records
  db: { ...owner, ssl, user: 'salon_web', password: settings.DB_APP_PASSWORD },
  // Used only by migrate.js, to create the tables
  ownerDb: { ...owner, ssl },
  // Used once, when there is no administrator yet
  firstAdmin: { email: settings.ADMIN_EMAIL, password: settings.ADMIN_PASSWORD },
  sampleData: settings.SAMPLE_DATA === 'true',
};
