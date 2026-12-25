const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const frontendRoutes = require('../routes/frontendRoutes');

test('same-origin hosting supports SPA refreshes without masking missing API routes, uploads or scripts', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'wastematch-web-'));
  await fs.writeFile(
    path.join(directory, 'index.html'),
    '<!doctype html><title>WasteMatch</title>',
  );
  await fs.writeFile(path.join(directory, 'app.js'), '/* test asset */');
  const app = express();
  app.use(frontendRoutes(directory));
  app.use((_request, response) =>
    response.status(404).json({ success: false }),
  );
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    const headers = { Accept: 'text/html' };
    for (const route of [
      '/',
      '/admin/customers',
      '/transactions/0123456789abcdef01234567',
    ]) {
      const page = await fetch(origin + route, { headers });
      assert.equal(page.status, 200);
      assert.match(await page.text(), /WasteMatch/);
      assert.match(page.headers.get('cache-control'), /no-cache/);
    }
    const asset = await fetch(origin + '/app.js');
    assert.match(await asset.text(), /test asset/);
    for (const route of [
      '/api/missing',
      '/uploads/materials/missing.webp',
      '/assets/missing',
      '/missing.js',
    ]) {
      const missing = await fetch(origin + route, { headers });
      assert.equal(missing.status, 404);
      assert.deepEqual(await missing.json(), { success: false });
    }
    assert.equal((await fetch(origin + '/dashboard')).status, 404);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await fs.rm(directory, { recursive: true, force: true });
  }
});
