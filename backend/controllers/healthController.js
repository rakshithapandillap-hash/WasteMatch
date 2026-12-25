const mongoose = require('mongoose');

function getHealth(_request, response) {
  const connected = mongoose.connection.readyState === 1;
  return response.status(connected ? 200 : 503).json({
    success: connected,
    message: connected
      ? 'WasteMatch API is running'
      : 'WasteMatch database is unavailable',
    database: connected ? 'connected' : 'unavailable',
  });
}

module.exports = { getHealth };
