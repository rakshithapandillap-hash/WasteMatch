const path = require('node:path');
const { once } = require('node:events');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const mongoose = require('mongoose');
const validateEnvironment = require('./config/environment');
const { validateAuthEnvironment } = require('./config/auth');
const connectDB = require('./config/db');
const { cloudSettings } = require('./utils/cloudImages');

let server;
let stopping = false;

async function start() {
  const { port } = validateEnvironment();
  validateAuthEnvironment();
  cloudSettings();
  await connectDB();
  if (stopping) return;

  const app = require('./app');
  const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : undefined;
  server = app.listen(port, host);
  await once(server, 'listening');
  console.info(`WasteMatch server running on port ${port}`);
}

async function shutdown() {
  if (stopping) return;
  stopping = true;
  await startup;

  try {
    if (server?.listening) {
      // Stop accepting connections and give current requests time to finish.
      const timer = setTimeout(() => server.closeAllConnections(), 5000);
      try {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    console.error('HTTP server shutdown failed.');
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
    } catch {
      console.error('MongoDB shutdown failed.');
      process.exitCode = 1;
    }
  }
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

const startup = start().catch((error) => {
  // Print only known configuration or connection errors, never driver details.
  const message = server
    ? error.code === 'EADDRINUSE'
      ? 'HTTP server port is already in use.'
      : 'HTTP server could not start.'
    : error.message;
  console.error(message);
  process.exitCode = 1;
  void shutdown();
});
