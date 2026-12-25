const mongoose = require('mongoose');
const configureMongoDns = require('./mongoDns');

const {
  User,
  MaterialListing,
  SavedMaterial,
  BuyerRequirement,
} = require('../models');

async function connectDB() {
  configureMongoDns();
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      dbName: 'wastematch',
      serverSelectionTimeoutMS: 5000,
    });
    await Promise.all([
      BuyerRequirement.init(),
      require('../models/Transaction').init(),
      require('../models/Review').init(),
      require('../models/Quotation').init(),
      User.init(),
      MaterialListing.init(),
      SavedMaterial.init(),
    ]);
  } catch {
    throw new Error(
      'MongoDB connection failed. Check the Atlas credentials, network access and cluster availability.',
    );
  }
  console.info('MongoDB connected successfully');
}

module.exports = connectDB;
