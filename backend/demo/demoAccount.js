const mongoose = require('mongoose');

function demoAccount(environment = process.env) {
  const { DEMO_BUSINESS_ID: id, DEMO_BUSINESS_NAME: name } = environment;
  if (!mongoose.isObjectIdOrHexString(id) || !name?.trim()) {
    throw new Error(
      'Set the authorized demo business ID and name in local configuration.',
    );
  }
  return { deccanId: id, deccanName: name.trim() };
}

module.exports = demoAccount;
