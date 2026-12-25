const assert = require('node:assert/strict');
const { Buffer, Blob } = require('node:buffer');
const { test } = require('node:test');
const { once } = require('node:events');
const { Writable } = require('node:stream');
const path = require('node:path');
const { readFile } = require('node:fs/promises');
const sharp = require('sharp');
const dotenv = require('dotenv');
const {
  cloudSettings,
  createCloudStorage,
  managedImage,
} = require('../utils/cloudImages');
const { classify } = require('../utils/imageMigration');
const validateEnvironment = require('../config/environment');
const openFixture = require('../test-support/marketplaceAtlas');

const id = 'a40c1223-2722-4632-8be4-e24964086ce5';
const publicId = 'wastematch/materials/' + id;
const url =
  'https://res.cloudinary.com/example/image/upload/v123/' + publicId + '.webp';

test('Cloudinary settings and delivery allowlist require managed HTTPS URLs', () => {
  assert.equal(cloudSettings({}), null);
  assert.throws(
    () => cloudSettings({ NODE_ENV: 'production' }),
    /CLOUDINARY_CLOUD_NAME/,
  );
  assert.throws(
    () => cloudSettings({ CLOUDINARY_CLOUD_NAME: 'private-test' }),
    /CLOUDINARY_API_KEY/,
  );
  assert.equal(managedImage(url, 'example'), publicId);
  for (const bad of [
    url.replace('https:', 'http:'),
    url.replace('res.cloudinary.com', 'res.cloudinary.com.example.test'),
    url.replace('v123/', 'v123/../'),
    url + '?token=test',
    url.replace('wastematch/materials', 'elsewhere'),
  ])
    assert.equal(managedImage(bad), null);
  assert.equal(managedImage(url, 'different'), null);
});

test('Cloudinary upload sends WebP privately, does not overwrite, and filters provider errors', async () => {
  let failed = false;
  const destroyed = [];
  const input = Buffer.from('WebP fixture');
  const storage = createCloudStorage(
    { cloud_name: 'example' },
    {
      config(value) {
        assert.equal(value.cloud_name, 'example');
      },
      uploader: {
        upload_stream(options, done) {
          assert.equal(options.public_id, publicId);
          assert.equal(options.overwrite, false);
          assert.equal(options.format, 'webp');
          return new Writable({
            write(chunk, _encoding, next) {
              assert.deepEqual(chunk, input);
              done(failed ? Error('private details') : null, {
                secure_url: url,
              });
              next();
            },
          });
        },
        async destroy(target) {
          destroyed.push(target);
        },
      },
    },
  );
  assert.deepEqual(await storage.put(input, id), { url, alt: '' });
  await storage.discard('https://outside.example/' + id + '.webp');
  await storage.discard(url);
  assert.deepEqual(destroyed, [publicId]);
  failed = true;
  await assert.rejects(
    storage.put(input, id),
    (e) => e.statusCode === 502 && !e.message.includes('private details'),
  );
});

test('migration inventory distinguishes bundled, managed and absent images', async () => {
  const bundle = path.join(__dirname, '../demo/assets');
  const { readdir } = require('node:fs/promises');
  const bundled = (await readdir(bundle)).find((file) =>
    /^[a-f0-9-]{36}\.webp$/.test(file),
  );
  const dirs = {
    bundled: bundle,
    local: path.join(bundle, 'absent-fixture-directory'),
  };
  assert.equal(
    await classify('/uploads/materials/' + bundled, dirs),
    'bundled',
  );
  assert.equal(
    await classify('/uploads/materials/' + id + '.webp', dirs),
    'missing',
  );
  assert.equal(await classify(url, dirs), 'cloud');
  assert.equal(
    await classify('https://example.test/custom.webp', dirs),
    'unknown',
  );
});

test(
  'live Cloudinary and Atlas verify authorized upload, secure session, and delivery after HTTP restart',
  {
    skip: process.env.WASTEMATCH_TEST_CLOUDINARY !== '1',
  },
  async () => {
    const env = dotenv.parse(await readFile(path.join(__dirname, '../.env')));
    const settings = cloudSettings({ ...env, NODE_ENV: 'production' });
    for (const key of [
      'CLOUDINARY_CLOUD_NAME',
      'CLOUDINARY_API_KEY',
      'CLOUDINARY_API_SECRET',
    ])
      process.env[key] = env[key];
    const origin = 'https://wastematch.example.test';
    const fixture = await openFixture(origin);
    const storage = createCloudStorage(settings);
    let uploaded;
    let replacement;
    try {
      process.env.NODE_ENV = 'production';
      assert.equal(
        validateEnvironment({
          ...env,
          NODE_ENV: 'production',
          CLIENT_URL: origin,
          PORT: '10000',
        }).port,
        10000,
      );
      const health = await fetch(fixture.url + '/api/health', {
        headers: { Origin: origin },
      });
      assert.equal(health.status, 200);
      assert.equal(health.headers.get('access-control-allow-origin'), origin);
      assert.equal(
        health.headers.get('access-control-allow-credentials'),
        'true',
      );
      const login = await fetch(fixture.url + '/api/auth/login', {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: fixture.approved.email,
          password: fixture.password,
        }),
      });
      assert.equal(login.status, 200);
      const cookie = login.headers.get('set-cookie');
      assert.match(cookie, /^__Host-wastematch_session=/);
      for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/'])
        assert.ok(cookie.includes(flag));
      const session = cookie.split(';')[0];
      assert.equal(
        (
          await fetch(fixture.url + '/api/auth/me', {
            headers: { Cookie: session },
          })
        ).status,
        200,
      );
      const listing = {
        title: 'Isolated Cloudinary QA stock',
        description: 'Clean metal offcuts for isolated storage verification.',
        category: 'Metals and alloys',
        condition: 'unused_offcut',
        transactionMode: 'sale',
        unit: 'kg',
        availableQuantity: 20,
        totalQuantity: 20,
        minOrderQuantity: 1,
        pricePerUnit: 15,
        pickupLocation: { city: 'Pune', state: 'Maharashtra' },
        isNonHazardousConfirmed: true,
      };
      const pixels = await sharp({
        create: { width: 3, height: 3, channels: 3, background: '#247a52' },
      })
        .png()
        .toBuffer();
      function form() {
        const data = new globalThis.FormData();
        data.append('data', JSON.stringify(listing));
        data.append(
          'images',
          new Blob([pixels], { type: 'image/png' }),
          'fixture.png',
        );
        return data;
      }
      const route = fixture.url + '/api/materials';
      assert.equal(
        (
          await fetch(route, {
            method: 'POST',
            headers: { Origin: origin },
            body: form(),
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await fetch(route, {
            method: 'POST',
            headers: {
              Origin: 'https://untrusted.example.test',
              Cookie: session,
            },
            body: form(),
          })
        ).status,
        403,
      );
      const result = await fetch(route, {
        method: 'POST',
        headers: { Origin: origin, Cookie: session },
        body: form(),
      });
      const body = await result.json();
      assert.equal(result.status, 201, body.message);
      uploaded = body.data.images[0].url;
      assert.ok(managedImage(uploaded, settings.cloud_name));
      await new Promise((resolve) => fixture.server.close(resolve));
      // Restart HTTP while retaining the same Atlas records. Delivery comes from Cloudinary.
      replacement = require('../app').listen(0, '127.0.0.1');
      await once(replacement, 'listening');
      const api = 'http://127.0.0.1:' + replacement.address().port;
      const detail = await fetch(api + '/api/materials/' + body.data._id).then(
        (response) => response.json(),
      );
      assert.equal(detail.data.images[0].url, uploaded);
      const delivered = await fetch(uploaded, {
        redirect: 'error',
        signal: globalThis.AbortSignal.timeout(15000),
      });
      assert.equal(delivered.status, 200);
      assert.match(delivered.headers.get('content-type'), /^image\//);
      const deliveredImage = sharp(Buffer.from(await delivered.arrayBuffer()));
      const metadata = await deliveredImage.metadata();
      assert.deepEqual([metadata.width, metadata.height], [3, 3]);
      const [red, green, blue] = await deliveredImage
        .removeAlpha()
        .raw()
        .toBuffer();
      assert.ok(
        green > red + 35 && green > blue + 20,
        'The CDN returned the uploaded green test photo',
      );
      const existing = await storage.put(
        await sharp(pixels).webp().toBuffer(),
        managedImage(uploaded).split('/').at(-1),
        { reuse: true },
      );
      assert.equal(existing.url, uploaded);
    } finally {
      if (replacement)
        await new Promise((resolve) => replacement.close(resolve));
      try {
        if (uploaded) await storage.discard(uploaded);
      } finally {
        await fixture.close();
      }
    }
  },
);
