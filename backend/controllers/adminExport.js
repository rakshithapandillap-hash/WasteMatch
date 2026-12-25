const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { recordConfig, listFilter, present } = require('../utils/adminRecords');
const AppError = require('../utils/AppError');

const cell = (value) => {
  const text =
    value instanceof Date ? value.toISOString() : String(value ?? '');
  const safe =
    typeof value !== 'number' && /^(?:\s*[=+@-]|[\t\r\n])/.test(text)
      ? "'" + text
      : text;
  return '"' + safe.replaceAll('"', '""') + '"';
};

const columns = {
  businesses: [
    ['Business', 'businessName'],
    ['Review status', 'reviewStatus'],
    ['Active', 'isActive'],
    ['City', 'city'],
    ['State', 'state'],
  ],
  materials: [
    ['Material', 'title'],
    ['Business', 'supplier.businessName'],
    ['Category', 'category'],
    ['Type', 'transactionMode'],
    ['Status', 'status'],
    ['Available', 'availableQuantity'],
    ['Reserved', 'reservedQuantity'],
    ['Unit', 'unit'],
  ],
  requests: [
    ['Reference', 'reference'],
    ['Material', 'material.title'],
    ['Buyer', 'buyer.businessName'],
    ['Supplier', 'supplier.businessName'],
    ['Type', 'transactionMode'],
    ['Status', 'status'],
  ],
  deals: [
    ['Reference', 'reference'],
    ['Material', 'material.title'],
    ['Buyer', 'buyer.businessName'],
    ['Supplier', 'supplier.businessName'],
    ['Type', 'transactionMode'],
    ['Status', 'status'],
    ['Quantity', 'reservedQuantity'],
    ['Unit', 'unit'],
  ],
};
function read(row, path) {
  return path.split('.').reduce((value, key) => value?.[key], row);
}
async function download(request, response) {
  const { directory } = request.params;
  if (!Object.hasOwn(columns, directory))
    throw new AppError('Report not found', 404);
  const config = recordConfig(directory);
  const filter = await listFilter(directory, request.query);
  const fields = [...columns[directory], ['Created (UTC)', 'createdAt']];
  const select = fields.map(([, path]) => path.split('.')[0]).join(' ');
  const query = config.Model.find(filter)
    .select(select + ' expiresAt')
    .sort({ _id: 1 })
    .lean();
  if (config.people) query.populate(config.people, 'businessName');
  const cursor = query.cursor({ batchSize: 100 });
  async function* lines() {
    try {
      yield fields.map(([label]) => cell(label)).join(',') + '\r\n';
      for await (const record of cursor) {
        const row = present(directory, record);
        yield (
          fields.map(([, path]) => cell(read(row, path))).join(',') + '\r\n'
        );
      }
    } finally {
      await cursor.close();
    }
  }
  response
    .attachment('wastematch-' + directory + '.csv')
    .type('text/csv; charset=utf-8');
  // pipeline applies backpressure and closes the stream on an interrupted download.
  try {
    await pipeline(Readable.from(lines()), response);
  } catch (error) {
    if (!request.aborted && error.code !== 'ERR_STREAM_PREMATURE_CLOSE')
      throw error;
  }
}
module.exports = { download, cell };
