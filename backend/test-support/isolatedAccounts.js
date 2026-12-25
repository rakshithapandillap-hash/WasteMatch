const mongoose = require('mongoose');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

// Test-only persistence seam. Requests still use Express, Mongoose validation,
// serialization, bcrypt and JWT; the fixture never opens a database connection.
function installIsolatedAccounts(mock) {
  const records = new Map();
  const audit = [];
  const matches = (record, filter) =>
    Object.entries(filter).every(
      ([key, value]) => String(record[key]) === String(value),
    );
  const select = (filter) =>
    [...records.values()].filter((record) => matches(record, filter));
  const read = (record) => (record ? User.hydrate(record) : null);

  mock.method(User.prototype, 'save', async function save() {
    await this.validate();
    const previous = records.get(this.id);
    if (
      select({ email: this.email }).some(
        (record) => String(record._id) !== this.id,
      )
    ) {
      const error = new Error('Duplicate email');
      error.code = 11000;
      error.keyPattern = { email: 1 };
      throw error;
    }
    this.createdAt = previous?.createdAt ?? new Date();
    this.updatedAt = new Date(
      Math.max(Date.now(), (previous?.updatedAt?.getTime() ?? 0) + 1),
    );
    records.set(this.id, this.toObject({ transform: false }));
    return this;
  });
  mock.method(User, 'create', async (fields) => new User(fields).save());
  mock.method(User, 'exists', async (filter) => Boolean(select(filter).length));
  mock.method(User, 'findById', (id) => {
    const result = Promise.resolve(read(records.get(String(id))));
    return Object.assign(result, { select: () => result });
  });
  mock.method(User, 'findOne', (filter) => {
    const result = async () => read(select(filter)[0]);
    return { select: result, session: result };
  });
  mock.method(User, 'find', (filter) => {
    const chain = {
      select: () => chain,
      sort: () => chain,
      skip: (offset) => ({
        limit: async (size) =>
          select(filter)
            .slice(offset, offset + size)
            .map(read),
      }),
    };
    return chain;
  });
  mock.method(User, 'countDocuments', async (filter) => select(filter).length);
  mock.method(mongoose.connection, 'transaction', async (operation) =>
    operation({}),
  );
  mock.method(AuditLog, 'create', async (entries) => {
    for (const entry of entries) {
      const log = new AuditLog(entry);
      await log.validate();
      audit.push(log);
    }
  });
  return { records, audit };
}

module.exports = installIsolatedAccounts;
