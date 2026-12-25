const { v2: cloudinary } = require('cloudinary');
const AppError = require('./AppError');

const directory = 'wastematch/materials/';
const validId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const urlPattern =
  /^https:\/\/res\.cloudinary\.com\/([a-z0-9_-]+)\/image\/upload\/v\d+\/(wastematch\/materials\/[a-f0-9-]{36})\.webp$/;

function cloudSettings(environment = process.env) {
  const {
    CLOUDINARY_CLOUD_NAME: cloudName,
    CLOUDINARY_API_KEY: key,
    CLOUDINARY_API_SECRET: secret,
  } = environment;
  if (!cloudName && !key && !secret && environment.NODE_ENV !== 'production')
    return null;
  if (!/^[a-z0-9_-]+$/.test(cloudName || '') || !key?.trim() || !secret?.trim())
    throw new Error(
      'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET together.',
    );
  return {
    cloud_name: cloudName,
    api_key: key,
    api_secret: secret,
    secure: true,
  };
}

function managedImage(url, cloudName) {
  const match = typeof url === 'string' && urlPattern.exec(url);
  if (
    !match ||
    (cloudName && match[1] !== cloudName) ||
    !validId.test(match[2].slice(directory.length))
  )
    return null;
  return match[2];
}

function createCloudStorage(settings, client = cloudinary) {
  client.config(settings);
  return {
    async put(webp, id, { reuse = false } = {}) {
      if (!validId.test(id))
        throw new Error('Invalid material image identifier');
      const publicId = directory + id;
      try {
        let result = await new Promise((resolve, reject) => {
          const stream = client.uploader.upload_stream(
            {
              resource_type: 'image',
              type: 'upload',
              public_id: publicId,
              format: 'webp',
              overwrite: false,
              unique_filename: false,
              timeout: 30000,
            },
            (error, response) => (error ? reject(error) : resolve(response)),
          );
          stream.on('error', reject);
          stream.end(webp);
        });
        // An idempotent migration may receive only { existing: true } on retry.
        if (result?.existing) {
          if (!reuse) throw new Error('Image identifier already exists');
          result = await client.api.resource(publicId, {
            resource_type: 'image',
            type: 'upload',
          });
        }
        if (managedImage(result?.secure_url, settings.cloud_name) !== publicId)
          throw new Error('Unexpected image delivery URL');
        return { url: result.secure_url, alt: '' };
      } catch {
        // Provider errors can contain request details. Return a stable, credential-free message.
        throw new AppError('Could not store the image. Please try again.', 502);
      }
    },
    async discard(url) {
      const publicId = managedImage(url, settings.cloud_name);
      if (publicId)
        await client.uploader.destroy(publicId, {
          resource_type: 'image',
          type: 'upload',
          invalidate: true,
        });
    },
  };
}

module.exports = { cloudSettings, createCloudStorage, managedImage };
