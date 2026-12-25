const multer = require('multer');
const AppError = require('../utils/AppError');

const receive = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 6,
    fileSize: 4 * 1024 * 1024,
    fields: 1,
    fieldSize: 32 * 1024,
    parts: 8,
  },
}).array('images', 6);

function materialUpload(request, response, next) {
  if (!request.is('multipart/form-data')) return next();
  return receive(request, response, (error) => {
    if (error) {
      const oversized =
        error.code === 'LIMIT_FILE_SIZE' || error.code === 'LIMIT_FIELD_VALUE';
      return next(
        new AppError(
          oversized
            ? 'Images must be 4 MB or smaller'
            : 'Upload up to six images and one data field',
          oversized ? 413 : 400,
        ),
      );
    }
    if (
      typeof request.body.data !== 'string' ||
      Object.keys(request.body).length !== 1
    ) {
      return next(
        new AppError('Include listing information in the data field'),
      );
    }
    try {
      request.body = JSON.parse(request.body.data);
    } catch {
      return next(new AppError('Listing data is not valid JSON'));
    }
    return next();
  });
}

module.exports = materialUpload;
