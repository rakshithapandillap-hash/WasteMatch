const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const sharp = require('sharp');
const AppError = require('./AppError');
const { cloudSettings, createCloudStorage } = require('./cloudImages');

const uploadDirectory = path.resolve(
  process.env.MATERIAL_UPLOAD_DIR ||
    path.join(__dirname, '../uploads/materials'),
);
const urlPrefix = '/uploads/materials/';
const storedName = /^[a-f0-9-]{36}\.webp$/;

function uploadPath(url) {
  if (typeof url !== 'string' || !url.startsWith(urlPrefix)) return null;
  const name = url.slice(urlPrefix.length);
  return storedName.test(name) ? path.join(uploadDirectory, name) : null;
}

async function removeImages(images, { discardNew = false } = {}) {
  for (const { url } of images) {
    const filename = uploadPath(url);
    if (!filename) {
      if (discardNew) {
        try {
          const settings = cloudSettings();
          if (settings) await createCloudStorage(settings).discard(url);
        } catch {
          console.error('Could not clean up a new material image');
        }
      }
      continue;
    }
    try {
      await fs.unlink(filename);
    } catch (error) {
      if (error.code !== 'ENOENT')
        console.error('Could not clean up a material image');
    }
  }
}

async function encodeRaster(buffer) {
  try {
    const raster = sharp(buffer, {
      limitInputPixels: 16000000,
      failOn: 'warning',
    });
    const { format, pages } = await raster.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format) || (pages ?? 1) !== 1)
      throw new Error();
    return await raster
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new AppError(
      'Use a valid, still JPEG, PNG or WebP image of at most 16 megapixels',
    );
  }
}

async function saveImages(files) {
  if (!files.length) return [];
  const settings = cloudSettings();
  const cloud = settings && createCloudStorage(settings);
  if (!cloud) await fs.mkdir(uploadDirectory, { recursive: true });
  const saved = [];
  try {
    for (const file of files) {
      const output = await encodeRaster(file.buffer);
      const id = randomUUID();
      if (cloud) {
        saved.push(await cloud.put(output, id));
        continue;
      }
      const filename = id + '.webp';
      const image = { url: urlPrefix + filename, alt: '' };
      await fs.writeFile(path.join(uploadDirectory, filename), output, {
        flag: 'wx',
      });
      saved.push(image);
    }
    return saved;
  } catch (error) {
    await removeImages(saved, { discardNew: true });
    throw error;
  }
}

function retainedImages(existing, selected, newCount) {
  if (
    selected !== undefined &&
    (!Array.isArray(selected) ||
      new Set(selected).size !== selected.length ||
      selected.some(
        (url) =>
          typeof url !== 'string' ||
          !existing.some((image) => image.url === url),
      ))
  ) {
    throw new AppError('Keep only images already attached to this listing');
  }
  const retained =
    selected === undefined
      ? existing
      : existing.filter((image) => selected.includes(image.url));
  if (retained.length + newCount > 6)
    throw new AppError('A listing can include at most six images');
  return retained;
}

module.exports = {
  uploadDirectory,
  saveImages,
  removeImages,
  retainedImages,
  encodeRaster,
};
