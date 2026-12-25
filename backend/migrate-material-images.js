const path = require('node:path');
const mongoose = require('mongoose');
const { cloudSettings, createCloudStorage } = require('./utils/cloudImages');
const { inventory, migrate } = require('./utils/imageMigration');

async function main() {
  const args = process.argv.slice(2);
  const apply =
    args.length === 2 && args[0] === '--apply' && args[1] === '--confirm';
  if (args.length && !apply)
    throw new Error('Use no arguments for inspection, or --apply --confirm.');
  require('dotenv').config({
    path: path.resolve(__dirname, '.env'),
    quiet: true,
  });
  const { uploadDirectory, encodeRaster } = require('./utils/materialImages');
  require('./config/mongoDns')();
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: 'wastematch',
    serverSelectionTimeoutMS: 7000,
    autoIndex: false,
    autoCreate: false,
  });
  const database = mongoose.connection.db;
  const dirs = {
    local: uploadDirectory,
    bundled: path.resolve(__dirname, 'demo/assets'),
  };
  const result = await inventory(database, dirs);
  console.log(
    JSON.stringify({
      counts: result.counts,
      demoListingReferences: result.demoListingReferences,
      affectedRecords: result.pending.length,
    }),
  );
  if (!apply) return;
  if (result.counts.conflict || result.counts.missing || result.counts.unknown)
    throw new Error(
      'Resolve missing, unknown or conflicting image sources before applying migration.',
    );
  if (!result.pending.length) return;
  const settings = cloudSettings();
  if (!settings)
    throw new Error(
      'Cloudinary credentials are required to migrate local images.',
    );
  const report = await migrate(
    database,
    dirs,
    result.pending,
    createCloudStorage(settings),
    encodeRaster,
  );
  console.log(JSON.stringify(report));
  if (report.skipped) process.exitCode = 1;
}

main()
  .catch(() => {
    console.error(
      'Image inventory or migration stopped. Check storage, database access and arguments. Existing files were preserved.',
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
