const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { managedImage } = require('./cloudImages');

const localPattern =
  /^\/uploads\/materials\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.webp$/;

async function fileExists(file) {
  try {
    return (await fs.stat(file)).isFile();
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function classify(url, directories) {
  if (managedImage(url)) return 'cloud';
  const id = typeof url === 'string' && localPattern.exec(url)?.[1];
  if (!id) return 'unknown';
  const filename = id + '.webp';
  const bundled = await fileExists(path.join(directories.bundled, filename));
  const local = await fileExists(path.join(directories.local, filename));
  if (bundled && local) return 'conflict';
  if (bundled) return 'bundled';
  return local ? 'local' : 'missing';
}

async function inventory(database, directories) {
  const counts = {
    bundled: 0,
    local: 0,
    cloud: 0,
    missing: 0,
    unknown: 0,
    conflict: 0,
  };
  const pending = [];
  let demoListingReferences = 0;
  for (const [name, field] of [
    ['materiallistings', 'images'],
    ['quotations', 'material.image'],
    ['transactions', 'material.image'],
  ]) {
    for await (const row of database
      .collection(name)
      .find(
        { [field]: { $exists: true } },
        { projection: { [field]: 1, demoKey: 1, __v: 1 } },
      )) {
      const value = field === 'images' ? row.images : row.material?.image;
      const images = field === 'images' ? value : value ? [value] : [];
      const localUrls = [];
      for (const image of images) {
        if (
          name === 'materiallistings' &&
          row.demoKey?.startsWith('wastematch-demo-v1:')
        )
          demoListingReferences++;
        const kind = await classify(image?.url, directories);
        counts[kind]++;
        if (kind === 'local') localUrls.push(image.url);
      }
      if (localUrls.length)
        pending.push({
          name,
          field,
          _id: row._id,
          version: row.__v,
          value,
          localUrls,
        });
    }
  }
  return { counts, pending, demoListingReferences };
}

async function migrate(database, directories, rows, storage, encodeRaster) {
  // Back up only affected image fields, not addresses, credentials or deal terms.
  const backupDir = path.resolve(__dirname, '../../tmp/cloudinary-migration');
  await fs.mkdir(backupDir, { recursive: true, mode: 0o700 });
  const backup = path.join(backupDir, randomUUID() + '.json');
  await fs.writeFile(backup, JSON.stringify(rows, null, 2), {
    flag: 'wx',
    mode: 0o600,
  });
  const urls = new Map();
  for (const row of rows) {
    for (const url of row.localUrls) {
      if (urls.has(url)) continue;
      const id = localPattern.exec(url)[1];
      const source = await fs.readFile(
        path.join(directories.local, id + '.webp'),
      );
      const webp = await encodeRaster(source);
      const digest = createHash('sha256')
        .update(webp)
        .digest('hex')
        .slice(0, 32);
      const assetId = digest.replace(
        /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
        '$1-$2-$3-$4-$5',
      );
      const image = await storage.put(webp, assetId, { reuse: true });
      const delivery = await fetch(image.url, {
        signal: globalThis.AbortSignal.timeout(15000),
        redirect: 'error',
      });
      await delivery.body?.cancel();
      if (
        !delivery.ok ||
        !delivery.headers.get('content-type')?.startsWith('image/')
      )
        throw new Error('Could not verify migrated photo delivery.');
      urls.set(url, image.url);
    }
  }
  const replace = (item) =>
    urls.has(item.url) ? { ...item, url: urls.get(item.url) } : item;
  let updated = 0;
  // Compare with the backed-up value so reruns and concurrent listing edits are safe.
  for (const { name, field, _id, version, value } of rows) {
    const listing = field === 'images';
    const filter = { _id, [field]: value };
    if (listing) filter.__v = version ?? { $exists: false };
    const result = await database.collection(name).updateOne(filter, {
      $set: { [field]: listing ? value.map(replace) : replace(value) },
      ...(listing && { $inc: { __v: 1 } }),
    });
    updated += result.modifiedCount;
  }
  return {
    updated,
    skipped: rows.length - updated,
    uploaded: urls.size,
    backup,
  };
}

module.exports = { classify, inventory, migrate };
