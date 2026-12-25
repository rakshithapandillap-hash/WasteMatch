const assert = require('node:assert/strict');
const { after, before, mock, test } = require('node:test');
const { once } = require('node:events');
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const installIsolatedAccounts = require('../test-support/isolatedAccounts');
const { SESSION_SECONDS, TOKEN_OPTIONS } = require('../config/auth');
const {
  authenticate,
  requireApprovedBusiness,
} = require('../middleware/authenticate');
const authRateLimit = require('../middleware/authRateLimit');
const errorHandler = require('../middleware/errorHandler');

process.env.JWT_SECRET = 'isolated-phase-four-fixture-secret-32-bytes';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.NODE_ENV = 'test';
const app = require('../app');

const password = 'Fixture-only phrase 123';
const business = {
  fullName: 'Test Customer',
  phone: '9876543210',
  email: 'isolated@example.test',
  password,
  businessName: 'Test Materials',
  businessType: 'recycler',
  industryCategory: 'Recycling',
  businessAddress: '10 Test Road',
  state: 'Tamil Nadu',
  city: 'Chennai',
  pinCode: '600001',
  businessPreference: 'both',
  preferredCategories: ['Metals and alloys'],
};
let fixture;
let server;
let base;
let customer;
let businessCookie;
let adminCookie;

async function call(
  path,
  { method = 'GET', body, cookie, origin = process.env.CLIENT_URL } = {},
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(origin ? { Origin: origin } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = response.headers.get('set-cookie');
  return {
    status: response.status,
    cookie: setCookie?.split(';')[0],
    setCookie,
    cacheControl: response.headers.get('cache-control'),
    retryAfter: response.headers.get('retry-after'),
    data: response.status === 204 ? null : await response.json(),
  };
}

before(async () => {
  fixture = installIsolatedAccounts(mock);
  const harness = express();
  harness.get(
    '/approved-test',
    authenticate,
    requireApprovedBusiness,
    (_request, response) => response.json({ allowed: true }),
  );
  harness.post('/rate-test', authRateLimit(2), (_request, response) =>
    response.json({ allowed: true }),
  );
  harness.use(errorHandler);
  harness.use(app);
  server = harness.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
  const registration = await call('/api/auth/register', {
    method: 'POST',
    body: business,
  });
  assert.equal(registration.status, 201);
  customer = registration.data.data;
  businessCookie = (
    await call('/api/auth/login', {
      method: 'POST',
      body: { email: business.email, password },
    })
  ).cookie;
  await User.create({
    fullName: 'Test Admin',
    email: 'admin@example.test',
    phone: business.phone,
    role: 'admin',
    passwordHash: await bcrypt.hash(password, 4),
  });
  adminCookie = (
    await call('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.test', password },
    })
  ).cookie;
  assert.ok(businessCookie && adminCookie);
});

after(async () => {
  if (server)
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  mock.restoreAll();
});

test('registration normalizes fields and stores a bcrypt hash outside responses', async () => {
  const result = await call('/api/auth/register', {
    method: 'POST',
    body: {
      ...business,
      email: '  SECOND@EXAMPLE.TEST ',
      fullName: ' Another Customer ',
    },
  });
  assert.equal(result.status, 201);
  const account = result.data.data;
  assert.equal(account.email, 'second@example.test');
  assert.equal(account.fullName, 'Another Customer');
  assert.equal(account.role, 'business');
  assert.equal(account.reviewStatus, 'pending');
  assert.equal(account.passwordHash, undefined);
  assert.equal(account.password, undefined);
  const hash = fixture.records.get(account._id).passwordHash;
  assert.notEqual(hash, password);
  assert.equal(await bcrypt.compare(password, hash), true);
});

test('registration rejects duplicate, invalid and privileged input', async () => {
  const register = (body) =>
    call('/api/auth/register', { method: 'POST', body });
  assert.equal(
    (await register({ ...business, email: business.email.toUpperCase() }))
      .status,
    409,
  );
  assert.equal(
    (await register({ ...business, password: 'short' })).status,
    400,
  );
  assert.equal((await register({ ...business, role: 'admin' })).status, 400);
  assert.equal(
    (await register({ ...business, pinCode: { $ne: null } })).status,
    400,
  );
});

test('login issues an expiring HttpOnly cookie and rejects bad credentials generically', async () => {
  const login = (email, candidate) =>
    call('/api/auth/login', {
      method: 'POST',
      body: { email, password: candidate },
    });
  const signedIn = await login(business.email, password);
  assert.equal(signedIn.status, 200);
  assert.match(signedIn.setCookie, /HttpOnly/i);
  assert.match(signedIn.setCookie, /SameSite=Lax/i);
  assert.match(signedIn.setCookie, /Max-Age=3600/i);
  assert.equal(signedIn.cacheControl, 'no-store');
  assert.equal(signedIn.data.data.passwordHash, undefined);
  const token = jwt.decode(signedIn.cookie.split('=')[1]);
  assert.equal(token.exp - token.iat, SESSION_SECONDS);
  const wrong = await login(business.email, 'wrong');
  const missing = await login('missing@example.test', password);
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.data, missing.data);
});

test('session lookup rejects missing, invalid and expired JWTs', async () => {
  const expired = jwt.sign({}, process.env.JWT_SECRET, {
    ...TOKEN_OPTIONS,
    subject: customer._id,
    expiresIn: -1,
  });
  for (const cookie of [
    undefined,
    'wastematch_session=invalid',
    `wastematch_session=${expired}`,
  ]) {
    assert.equal((await call('/api/auth/me', { cookie })).status, 401);
  }
  assert.equal(
    (await call('/api/auth/me', { cookie: businessCookie })).data.data._id,
    customer._id,
  );
});

test('cookie writes require the exact frontend Origin and logout clears the cookie', async () => {
  for (const origin of [null, 'https://untrusted.example']) {
    const result = await call('/api/auth/logout', {
      method: 'POST',
      origin,
      cookie: businessCookie,
    });
    assert.equal(result.status, 403);
    assert.equal(result.setCookie, null);
  }
  const out = await call('/api/auth/logout', {
    method: 'POST',
    cookie: businessCookie,
  });
  assert.equal(out.status, 204);
  assert.match(out.setCookie, /^wastematch_session=;/);
});

test('customers can read and update their own profile without changing privileged fields', async () => {
  const own = await call('/api/customers/me', { cookie: businessCookie });
  assert.equal(own.status, 200);
  assert.equal(own.data.data._id, customer._id);
  const patch = (body) =>
    call('/api/customers/me', {
      method: 'PATCH',
      body,
      cookie: businessCookie,
    });
  for (const field of [
    'role',
    'passwordHash',
    'reviewStatus',
    'reviewNotes',
    'isActive',
    'email',
  ]) {
    assert.equal((await patch({ [field]: 'forbidden' })).status, 400);
  }
  assert.equal(
    (await patch({ businessDescription: 'Recovered stock' })).data.data
      .businessDescription,
    'Recovered stock',
  );
});

test('administrators alone can list and read customer records', async () => {
  assert.equal((await call('/api/customers')).status, 401);
  assert.equal(
    (await call('/api/customers', { cookie: businessCookie })).status,
    403,
  );
  assert.equal(
    (await call(`/api/customers/${customer._id}`, { cookie: businessCookie }))
      .status,
    403,
  );
  assert.equal(
    (await call('/api/customers/me', { cookie: adminCookie })).status,
    403,
  );
  const list = await call('/api/customers?page=1', { cookie: adminCookie });
  assert.equal(list.status, 200);
  assert.ok(
    list.data.data.every(
      (item) => item._id !== undefined && item.passwordHash === undefined,
    ),
  );
  assert.equal(
    (await call(`/api/customers/${customer._id}`, { cookie: adminCookie }))
      .status,
    200,
  );
  assert.equal(
    (await call('/api/customers/invalid', { cookie: adminCookie })).status,
    400,
  );
  assert.equal(
    (
      await call('/api/customers/0123456789abcdef01234567', {
        cookie: adminCookie,
      })
    ).status,
    404,
  );
});

test('review requires an administrator and current profile; material edits reset approval', async () => {
  assert.equal(
    (await call('/approved-test', { cookie: businessCookie })).status,
    403,
  );
  const profile = (await call('/api/customers/me', { cookie: businessCookie }))
    .data.data;
  const review = (cookie, body) =>
    call(`/api/customers/${customer._id}/review`, {
      method: 'PATCH',
      cookie,
      body,
    });
  const approval = { status: 'approved', profileUpdatedAt: profile.updatedAt };
  assert.equal((await review(businessCookie, approval)).status, 403);
  assert.equal(
    (await review(adminCookie, { ...approval, profileUpdatedAt: '2001-01-01' }))
      .status,
    409,
  );
  assert.equal(
    (await review(adminCookie, { ...approval, status: 'changes_requested' }))
      .status,
    400,
  );
  const approved = await review(adminCookie, approval);
  assert.equal(approved.status, 200);
  assert.equal(approved.data.data.reviewStatus, 'approved');
  assert.ok(approved.data.data.reviewedAt);
  assert.equal(fixture.audit[0].entityId.toString(), customer._id);
  assert.equal(fixture.audit[0].metadata.status, 'approved');
  assert.equal(
    (
      await review(adminCookie, {
        ...approval,
        profileUpdatedAt: approved.data.data.updatedAt,
      })
    ).status,
    409,
  );
  assert.equal(
    (await call('/approved-test', { cookie: businessCookie })).status,
    200,
  );
  const edited = await call('/api/customers/me', {
    method: 'PATCH',
    cookie: businessCookie,
    body: { city: 'Coimbatore' },
  });
  assert.equal(edited.data.data.reviewStatus, 'pending');
  assert.equal(edited.data.data.reviewedBy, null);
  assert.equal(
    (await call('/approved-test', { cookie: businessCookie })).status,
    403,
  );
});

test('deactivation requires confirmation and reauthentication, then denies old sessions', async () => {
  const deactivate = (password, confirmation) =>
    call('/api/customers/me', {
      method: 'DELETE',
      cookie: businessCookie,
      body: { password, confirmation },
    });
  assert.equal((await deactivate(password, 'no')).status, 400);
  assert.equal((await deactivate('wrong', 'DEACTIVATE')).status, 401);
  const result = await deactivate(password, 'DEACTIVATE');
  assert.equal(result.status, 204);
  assert.equal(fixture.records.get(customer._id).isActive, false);
  assert.equal(
    (await call('/api/auth/me', { cookie: businessCookie })).status,
    403,
  );
  assert.equal(
    (
      await call('/api/auth/login', {
        method: 'POST',
        body: { email: business.email, password },
      })
    ).status,
    401,
  );
});

test('authentication limiter rejects repeated attempts with Retry-After', async () => {
  for (let index = 0; index < 2; index += 1) {
    assert.equal((await call('/rate-test', { method: 'POST' })).status, 200);
  }
  const limited = await call('/rate-test', { method: 'POST' });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.retryAfter) > 0);
});

test('authentication configuration requires a strong secret and HTTPS in production', () => {
  const { validateAuthEnvironment } = require('../config/auth');
  assert.throws(
    () => validateAuthEnvironment({ JWT_SECRET: '' }),
    /JWT_SECRET/,
  );
  assert.throws(
    () => validateAuthEnvironment({ JWT_SECRET: 'a'.repeat(64) }),
    /JWT_SECRET/,
  );
  assert.throws(
    () =>
      validateAuthEnvironment({
        JWT_SECRET: process.env.JWT_SECRET,
        NODE_ENV: 'production',
        CLIENT_URL: 'http://localhost:5173',
      }),
    /HTTPS/,
  );
  assert.doesNotThrow(() =>
    validateAuthEnvironment({
      JWT_SECRET: process.env.JWT_SECRET,
      NODE_ENV: 'production',
      CLIENT_URL: 'https://wastematch.example',
    }),
  );
});
