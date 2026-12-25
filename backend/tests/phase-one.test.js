const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, before, test } = require('node:test');
const { spawnSync } = require('node:child_process');
const app = require('../app');
const validateEnvironment = require('../config/environment');

const valid = {
  CLIENT_URL: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/wastematch',
};
let server;
let origin;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('health reports an unavailable database and omits framework headers', async () => {
  const response = await fetch(`${origin}/api/health`);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'WasteMatch database is unavailable',
    database: 'unavailable',
  });
});

test('unknown routes return a consistent 404', async () => {
  const response = await fetch(`${origin}/api/invalid-route`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Requested resource not found',
  });
});

test('the JSON parser handles malformed and oversized requests before routing', async () => {
  for (const [body, expectedStatus, message] of [
    ['{"broken":', 400, 'Malformed request body'],
    [
      JSON.stringify({ value: 'x'.repeat(33 * 1024) }),
      413,
      'Request body is too large',
    ],
  ]) {
    const response = await fetch(`${origin}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(response.status, expectedStatus);
    assert.deepEqual(await response.json(), { success: false, message });
  }
});

test('valid configuration allows the default port and an unset JWT secret', () => {
  assert.deepEqual(validateEnvironment(valid), { port: 5000 });
});

test('configuration rejects invalid values without exposing credentials', () => {
  for (const [override, message] of [
    [{ PORT: '70000' }, /PORT must be an integer/],
    [{ MONGODB_URI: '' }, /MONGODB_URI is required/],
    [
      {
        MONGODB_URI: 'mongodb+srv://user:<db_password>@example.net/wastematch',
      },
      /Replace the database password placeholder/,
    ],
    [
      { MONGODB_URI: 'https://user:private-value@example.net/wastematch' },
      /^Error: MONGODB_URI must be a valid MongoDB connection string\.$/,
    ],
    [
      { MONGODB_URI: 'mongodb://127.0.0.1/test' },
      /must select the wastematch database/,
    ],
    [
      { CLIENT_URL: 'http://localhost:5173/path' },
      /CLIENT_URL must be an HTTP or HTTPS origin/,
    ],
  ]) {
    assert.throws(
      () => validateEnvironment({ ...valid, ...override }),
      message,
    );
  }
});

test('startup with missing or unreachable MongoDB exits without listening', () => {
  for (const [uri, message] of [
    ['', /MONGODB_URI is required/],
    [
      'mongodb://test-user:private-value@127.0.0.1:1/wastematch',
      /MongoDB connection failed/,
    ],
  ]) {
    const result = spawnSync(process.execPath, ['server.js'], {
      cwd: require('node:path').resolve(__dirname, '..'),
      env: {
        ...process.env,
        PORT: '5000',
        NODE_ENV: 'test',
        JWT_SECRET: 'isolated-fixture-phase-one-32-byte-key',
        ...valid,
        MONGODB_URI: uri,
      },
      encoding: 'utf8',
      timeout: 12000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stderr, /private-value|mongodb:\/\//);
    assert.doesNotMatch(result.stdout, /server running/);
  }
});
