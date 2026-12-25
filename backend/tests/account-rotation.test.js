const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { User, AuditLog } = require('../models');
const rotateAdmin = require('../utils/rotateAdmin');
const { listAdmins, recoverAdmin } = rotateAdmin;
const demoAccount = require('../demo/demoAccount');
const openFixture = require('../test-support/marketplaceAtlas');

test('account-specific seeding requires an explicit local account', () => {
  assert.throws(() => demoAccount({}), /authorized demo business/);
});

test(
  'Atlas administrator rotation and recovery preserve identity and revoke old sessions',
  {
    skip: process.env.WASTEMATCH_TEST_ATLAS !== '1',
  },
  async () => {
    const fixture = await openFixture();
    try {
      await AuditLog.init();
      const owner = await User.findById(fixture.approved.id).select(
        '+passwordHash',
      );
      const admin = await User.create({
        fullName: 'Isolated admin fixture',
        businessName: 'Isolated admin fixture',
        email: 'previous-admin@example.test',
        phone: '9876543210',
        passwordHash: owner.passwordHash,
        role: 'admin',
      });
      async function login(email, password) {
        const response = await fetch(fixture.url + '/api/auth/login', {
          method: 'POST',
          headers: {
            Origin: fixture.origin,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password }),
        });
        return {
          status: response.status,
          cookie: response.headers.get('set-cookie')?.split(';')[0],
        };
      }
      const old = await login(admin.email, fixture.password);
      const business = await login(owner.email, fixture.password);
      assert.equal(old.status, 200);
      assert.equal(business.status, 200);
      const request = {
        currentEmail: admin.email,
        currentPassword: fixture.password,
        newEmail: 'rotated-admin@example.test',
        newPassword: randomBytes(24).toString('hex'),
      };
      await assert.rejects(
        rotateAdmin({ ...request, currentPassword: 'Wrong fixture password' }),
        /Could not verify/,
      );
      await rotateAdmin(request);
      assert.equal((await login(admin.email, fixture.password)).status, 401);
      assert.equal(
        (await login(request.newEmail, fixture.password)).status,
        401,
      );
      const session = await login(request.newEmail, request.newPassword);
      assert.equal(session.status, 200);
      async function get(route, cookie) {
        return fetch(fixture.url + route, {
          headers: cookie ? { Cookie: cookie } : {},
        });
      }
      assert.equal((await get('/api/auth/me', old.cookie)).status, 401);
      assert.equal((await get('/api/auth/me')).status, 401);
      assert.equal((await get('/api/auth/me', business.cookie)).status, 200);
      assert.equal(
        (await get('/api/admin/overview', business.cookie)).status,
        403,
      );
      assert.equal(
        (await get('/api/admin/overview', session.cookie)).status,
        200,
      );
      const profile = await (await get('/api/auth/me', session.cookie)).json();
      assert.equal(profile.data._id, admin.id);
      assert.equal(profile.data.role, 'admin');
      assert.equal(profile.data.sessionVersion, undefined);
      assert.equal(profile.data.passwordHash, undefined);
      assert.equal(
        await AuditLog.countDocuments({
          entityId: admin._id,
          action: 'admin_credentials_rotated',
        }),
        1,
      );
      const admins = await listAdmins();
      assert.deepEqual(admins, [
        { email: request.newEmail, role: 'admin', isActive: true },
      ]);
      const recovery = {
        targetEmail: request.newEmail,
        confirmation: request.newEmail,
        newPassword: randomBytes(24).toString('hex'),
      };
      await assert.rejects(
        recoverAdmin({ ...recovery, confirmation: owner.email }),
        /confirmation did not match/,
      );
      await assert.rejects(
        recoverAdmin({
          ...recovery,
          targetEmail: owner.email,
          confirmation: owner.email,
        }),
        /No active administrator/,
      );
      await recoverAdmin(recovery);
      assert.equal(
        (await login(request.newEmail, request.newPassword)).status,
        401,
      );
      assert.equal((await get('/api/auth/me', session.cookie)).status, 401);
      const recovered = await login(
        'admin@wastematch.example',
        recovery.newPassword,
      );
      assert.equal(recovered.status, 200);
      const recoveredProfile = await (
        await get('/api/auth/me', recovered.cookie)
      ).json();
      assert.equal(recoveredProfile.data._id, admin.id);
      assert.equal(
        (await get('/api/admin/overview', recovered.cookie)).status,
        200,
      );
      assert.equal(
        (await get('/api/admin/overview', business.cookie)).status,
        403,
      );
      assert.equal((await get('/api/auth/me', business.cookie)).status, 200);
      assert.equal(
        await AuditLog.countDocuments({
          entityId: admin._id,
          action: {
            $in: ['admin_credentials_rotated', 'admin_credentials_recovered'],
          },
        }),
        2,
      );
    } finally {
      await fixture.close();
    }
  },
);
