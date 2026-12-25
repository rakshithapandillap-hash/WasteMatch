const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { Blob, Buffer } = require('node:buffer');
const jwt = require('jsonwebtoken');
const sharp = require('sharp');
const MaterialListing = require('../models/MaterialListing');
const { TOKEN_OPTIONS } = require('../config/auth');
const {
  materialInput,
  publicQuery,
  objectId,
} = require('../utils/materialInput');
const openMarketplaceFixture = require('../test-support/marketplaceAtlas');

const input = {
  title: 'QA chromium offcuts',
  description: 'Reusable steel offcuts for the isolated Phase 5 test.',
  category: 'Metals and alloys',
  condition: 'unused_offcut',
  transactionMode: 'sale',
  unit: 'kg',
  totalQuantity: 20,
  availableQuantity: 15,
  minOrderQuantity: 5,
  pricePerUnit: 40,
  pickupLocation: {
    city: 'Chennai',
    state: 'Tamil Nadu',
    address: 'Private pickup address',
  },
  isNonHazardousConfirmed: true,
};

test('material input protects ownership and enforces compatible quantities and prices', () => {
  assert.throws(
    () => materialInput({ ...input, supplier: 'forged' }),
    /unsupported field/,
  );
  assert.throws(
    () => materialInput({ ...input, availableQuantity: 30 }),
    /cover available stock/,
  );
  assert.throws(
    () => materialInput({ ...input, unit: 'Roll', availableQuantity: 1.5 }),
    /whole-number/,
  );
  assert.throws(
    () => materialInput({ ...input, pricePerUnit: 0 }),
    /positive price/,
  );
  assert.throws(
    () => materialInput({ ...input, isNonHazardousConfirmed: false }),
    /non-hazardous/,
  );
  for (const transactionMode of ['exchange', 'donation']) {
    assert.equal(
      materialInput({ ...input, transactionMode, pricePerUnit: 0 })
        .pricePerUnit,
      0,
    );
  }
  assert.throws(() => objectId('invalid'), /Invalid material identifier/);
});

test('marketplace filter validation gates comparisons and treats location as literal text', () => {
  for (const query of [
    { minPrice: '4' },
    { minQuantity: '6' },
    { sort: 'price-asc' },
  ]) {
    assert.throws(() => publicQuery(query), /Select a unit/);
  }
  assert.throws(
    () => publicQuery({ category: { $ne: null } }),
    /Invalid category/,
  );
  assert.throws(
    () => publicQuery({ unit: 'kg', minPrice: '9', maxPrice: '7' }),
    /Minimum price/,
  );
  assert.throws(
    () => publicQuery({ unit: 'kg', mode: 'donation', sort: 'price-asc' }),
    /sale listings/,
  );
  const { filter, page, limit, sort } = publicQuery({
    q: 'steel -chrome',
    unit: 'kg',
    sort: 'price-desc',
    location: 'Chennai.*',
    page: '2',
    limit: '4',
  });
  assert.equal(filter.$text.$search, 'steel chrome');
  assert.equal(
    filter.$or[0]['pickupLocation.city'].test('Chennai warehouse'),
    false,
  );
  assert.equal(filter.$or[0]['pickupLocation.city'].test('Chennai.*'), true);
  assert.equal(filter.transactionMode, 'sale');
  assert.deepEqual(
    { page, limit, sort },
    { page: 2, limit: 4, sort: { pricePerUnit: -1, _id: -1 } },
  );
});

const { FormData } = globalThis;

async function tinyPng() {
  return sharp({
    create: { width: 10, height: 10, channels: 3, background: '#102d23' },
  })
    .png()
    .toBuffer();
}

test('image validation decodes and normalizes raster files and rejects unsafe inputs', async () => {
  const { encodeRaster, retainedImages } = require('../utils/materialImages');
  const converted = await encodeRaster(await tinyPng());
  assert.equal((await sharp(converted).metadata()).format, 'webp');
  await assert.rejects(
    encodeRaster(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    /valid, still JPEG/,
  );
  await assert.rejects(
    encodeRaster(Buffer.from('not a raster file')),
    /valid, still JPEG/,
  );
  assert.throws(
    () => retainedImages([{ url: '/allowed.webp' }], ['/foreign.webp'], 0),
    /already attached/,
  );
  assert.throws(() => retainedImages([], [], 7), /six images/);
});

const verifyAtlas = process.env.WASTEMATCH_TEST_ATLAS === '1';
let fixture;
let first;
let second;
let soldOut;
const session = (account) =>
  'wastematch_session=' +
  jwt.sign({}, process.env.JWT_SECRET, {
    ...TOKEN_OPTIONS,
    subject: account.id,
    expiresIn: '5m',
  });
async function call(url, { account, method = 'GET', data, form, origin } = {}) {
  const headers = { Origin: origin || fixture.origin };
  if (account) headers.Cookie = session(account);
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch(fixture.url + url, {
    method,
    headers,
    body: form || (data && JSON.stringify(data)),
  });
  return {
    status: response.status,
    payload: response.status === 204 ? null : await response.json(),
  };
}

before(async () => {
  if (verifyAtlas) fixture = await openMarketplaceFixture();
});
after(async () => {
  if (fixture) {
    console.info('Isolated Atlas QA database: ' + fixture.database);
    await fixture.close();
  }
});

test(
  'Atlas: approved publishing, owner inventory and invalid or unauthorized input',
  { skip: !verifyAtlas },
  async () => {
    const create = (account, data = input) =>
      call('/api/materials', { account, method: 'POST', data });
    assert.equal((await create()).status, 401);
    assert.equal((await create(fixture.pending)).status, 403);
    assert.equal((await create(fixture.inactive)).status, 403);
    assert.equal(
      (await create(fixture.approved, { ...input, pricePerUnit: 0 })).status,
      400,
    );
    assert.equal(
      (await call('/api/materials/mine', { account: fixture.pending })).status,
      403,
    );
    const one = await create(fixture.approved);
    assert.equal(one.status, 201, one.payload?.message);
    first = one.payload.data;
    const two = await create(fixture.approved, {
      ...input,
      title: 'QA chromium steel sheets',
      pricePerUnit: 80,
      availableQuantity: 7,
    });
    assert.equal(two.status, 201);
    second = two.payload.data;
    const unavailable = await create(fixture.approved, {
      ...input,
      title: 'QA chromium insufficient stock',
      availableQuantity: 1,
    });
    assert.equal(unavailable.status, 201);
    soldOut = unavailable.payload.data;
    const owned = await call('/api/materials/mine?status=active&q=chromium', {
      account: fixture.approved,
    });
    assert.equal(owned.status, 200);
    assert.equal(owned.payload.pagination.total, 3);
  },
);

test(
  'Atlas: public filters, one-unit price sorting, pagination and confidential supplier fields',
  { skip: !verifyAtlas },
  async () => {
    // These records simulate suppliers whose eligibility changed after publication.
    await MaterialListing.create({ ...input, supplier: fixture.pending._id });
    await MaterialListing.create({ ...input, supplier: fixture.inactive._id });
    const path =
      '/api/materials?q=chromium&category=Metals%20and%20alloys&location=Chennai&condition=unused_offcut&mode=sale&unit=kg&minPrice=10&maxPrice=100&minQuantity=5&sort=price-desc&limit=1';
    const result = await call(path);
    assert.equal(result.status, 200, result.payload?.message);
    assert.equal(result.payload.pagination.total, 2);
    assert.equal(result.payload.data[0]._id, second._id);
    const row = result.payload.data[0];
    assert.deepEqual(Object.keys(row.supplier), ['businessName']);
    assert.equal(row.pickupLocation.address, undefined);
    assert.equal((await call(path + '&page=2')).payload.data[0]._id, first._id);
    assert.equal(
      (await call('/api/materials?availability=limited')).payload.pagination
        .total,
      1,
    );
    assert.equal((await call('/api/materials/' + soldOut._id)).status, 404);
    assert.equal((await call('/api/materials/no')).status, 400);
    assert.equal((await call('/api/materials/' + first._id)).status, 200);
  },
);

test(
  'Atlas: saved data is private and a duplicate request is idempotent',
  { skip: !verifyAtlas },
  async () => {
    const endpoint = '/api/saved-materials/' + first._id;
    assert.equal((await call(endpoint, { method: 'PUT' })).status, 401);
    for (let number = 0; number < 2; number += 1) {
      assert.equal(
        (await call(endpoint, { method: 'PUT', account: fixture.pending }))
          .status,
        204,
      );
    }
    const own = await call('/api/saved-materials', {
      account: fixture.pending,
    });
    assert.equal(own.payload.pagination.total, 1);
    assert.equal(own.payload.data[0].listing._id, first._id);
    assert.equal(
      (
        await call('/api/saved-materials/status?ids=' + first._id, {
          account: fixture.pending,
        })
      ).payload.data[0],
      first._id,
    );
    assert.equal(
      (await call('/api/saved-materials', { account: fixture.other })).payload
        .pagination.total,
      0,
    );
    assert.equal(
      (await call(endpoint, { method: 'DELETE', account: fixture.other }))
        .status,
      204,
    );
    assert.equal(
      (await call(endpoint, { account: fixture.pending })).payload.data.saved,
      true,
    );
    assert.equal(
      (await call(endpoint, { method: 'DELETE', account: fixture.pending }))
        .status,
      204,
    );
    assert.equal(
      (await call(endpoint, { account: fixture.pending })).payload.data.saved,
      false,
    );
  },
);

test(
  'Atlas: trusted owner edits, image uploads and historical withdrawal',
  { skip: !verifyAtlas },
  async () => {
    const endpoint = '/api/materials/' + first._id;
    assert.equal(
      (
        await call(endpoint, {
          account: fixture.other,
          method: 'PATCH',
          data: { title: 'Wrong owner' },
        })
      ).status,
      404,
    );
    assert.equal(
      (await call(endpoint, { account: fixture.other, method: 'DELETE' }))
        .status,
      404,
    );
    assert.equal(
      (
        await call(endpoint, {
          account: fixture.approved,
          method: 'PATCH',
          data: { title: 'Wrong origin' },
          origin: 'http://localhost:9999',
        })
      ).status,
      403,
    );
    function upload(bytes, type) {
      const form = new FormData();
      form.append(
        'data',
        JSON.stringify({ title: 'QA updated chromium offcuts' }),
      );
      form.append('images', new Blob([bytes], { type }), 'fixture.png');
      return call(endpoint, {
        account: fixture.approved,
        method: 'PATCH',
        form,
      });
    }
    assert.equal(
      (await upload(Buffer.from('<svg/>'), 'image/png')).status,
      400,
    );
    const updated = await upload(await tinyPng(), 'image/png');
    assert.equal(updated.status, 200, updated.payload?.message);
    const url = updated.payload.data.images[0].url;
    const image = await fetch(fixture.url + url);
    assert.equal(image.headers.get('content-type'), 'image/webp');
    assert.equal(image.status, 200);
    assert.equal(
      (await sharp(Buffer.from(await image.arrayBuffer())).metadata()).format,
      'webp',
    );
    const removed = await call(endpoint, {
      account: fixture.approved,
      method: 'PATCH',
      data: { keepImages: [] },
    });
    assert.equal(removed.status, 200);
    assert.equal((await fetch(fixture.url + url)).status, 404);
    assert.equal(
      (await call(endpoint, { account: fixture.approved, method: 'DELETE' }))
        .status,
      204,
    );
    assert.equal((await call(endpoint)).status, 404);
    assert.equal(
      (
        await call('/api/materials/mine/' + first._id, {
          account: fixture.approved,
        })
      ).payload.data.status,
      'withdrawn',
    );
  },
);
