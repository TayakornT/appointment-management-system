// Starts the application: the pages and the API.
import app from './app.js';
import { env } from './config/env.js';
import { migrate } from './config/migrate.js';
import { firstStart } from './setup/firstStart.js';

try {
  await migrate();
  await firstStart();
} catch (error) {
  console.error('The application could not start:', error.message);
  process.exit(1);
}

app.listen(env.port, env.host, (error) => {
  if (error) {
    console.error(`Could not start on port ${env.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(env.production ? `The application is running on port ${env.port}` : `The application is running at http://127.0.0.1:${env.port}`);
});
