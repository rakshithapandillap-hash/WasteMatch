const { MongoClient } = require('mongoose').mongo;

function validateEnvironment(environment = process.env) {
  const portText = environment.PORT ?? '5000';
  const port = Number(portText);
  if (
    !/^\d+$/.test(portText) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error('PORT must be an integer from 1 to 65535.');
  }

  const connectionString = environment.MONGODB_URI;
  if (!connectionString) {
    throw new Error('MONGODB_URI is required.');
  }
  if (/<db_password>|%3cdb_password%3e/i.test(connectionString)) {
    throw new Error(
      'Replace the database password placeholder in backend/.env.',
    );
  }

  // The driver validates both Atlas SRV URIs and standard MongoDB seed lists.
  let databaseName;
  try {
    databaseName = new MongoClient(connectionString).options.dbName;
  } catch {
    throw new Error('MONGODB_URI must be a valid MongoDB connection string.');
  }
  if (databaseName !== 'wastematch') {
    throw new Error('MONGODB_URI must select the wastematch database.');
  }
  if (
    environment.NODE_ENV &&
    !['development', 'test', 'production'].includes(environment.NODE_ENV)
  ) {
    throw new Error('NODE_ENV must be development, test or production.');
  }
  try {
    const origin = new URL(environment.CLIENT_URL);
    if (
      !['http:', 'https:'].includes(origin.protocol) ||
      origin.origin !== environment.CLIENT_URL
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      'CLIENT_URL must be an HTTP or HTTPS origin without a trailing slash.',
    );
  }

  if (environment.TRUST_PROXY_HOPS && environment.TRUST_PROXY_HOPS !== '1') {
    throw new Error('TRUST_PROXY_HOPS must be unset or 1.');
  }
  return { port };
}

module.exports = validateEnvironment;
