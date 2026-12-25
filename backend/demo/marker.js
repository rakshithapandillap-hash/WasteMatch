const PREFIX = 'wastematch-demo-v1:';
const demoFilter = { $regex: /^wastematch-demo-v1:/ };

function markDemoSchema(schema) {
  schema.add({ demoKey: { type: String, select: false, immutable: true } });
  schema.index({ demoKey: 1 }, { unique: true, sparse: true });
}

module.exports = { PREFIX, demoFilter, markDemoSchema };
