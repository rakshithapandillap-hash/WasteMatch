const parserErrors = {
  'entity.parse.failed': [400, 'Malformed request body'],
  'entity.too.large': [413, 'Request body is too large'],
  'parameters.too.many': [413, 'Too many request parameters'],
  'encoding.unsupported': [415, 'Unsupported request encoding'],
  'charset.unsupported': [415, 'Unsupported request character set'],
  'request.aborted': [400, 'Incomplete request body'],
  'request.size.invalid': [400, 'Invalid request body size'],
  'querystring.parse.rangeError': [400, 'Invalid form data'],
};

function formatMongooseErrors(error) {
  if (error?.name === 'ValidationError' && error.errors) {
    const details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return {
      status: 400,
      body: {
        success: false,
        message: 'Validation failed',
        errors: details,
      },
    };
  }

  if (error?.name === 'CastError') {
    const message =
      error.path === '_id'
        ? 'Invalid resource identifier'
        : `Invalid value for ${error.path || 'field'}`;
    return {
      status: 400,
      body: { success: false, message },
    };
  }

  if (error?.name === 'VersionError') {
    return {
      status: 409,
      body: {
        success: false,
        message: 'Profile changed. Reload and try again.',
      },
    };
  }

  if (error?.code === 11000) {
    const duplicateFields = Object.keys(
      error.keyPattern || error.keyValue || {},
    );
    const fieldName = duplicateFields[0];
    return {
      status: 409,
      body: {
        success: false,
        message: fieldName
          ? `${fieldName} already exists`
          : 'Duplicate record already exists',
      },
    };
  }

  return null;
}

function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(new Error('Response already started'));
  }

  if (error?.type && parserErrors[error.type]) {
    const [status, message] = parserErrors[error.type];
    return response.status(status).json({ success: false, message });
  }

  if (error?.isOperational && Number.isInteger(error.statusCode)) {
    const body = { success: false, message: error.message };
    if (error.errors) {
      body.errors = error.errors;
    }
    return response.status(error.statusCode).json(body);
  }

  const mongooseResponse = formatMongooseErrors(error);
  if (mongooseResponse) {
    return response.status(mongooseResponse.status).json(mongooseResponse.body);
  }

  console.error('Unexpected request error');
  return response
    .status(500)
    .json({ success: false, message: 'An unexpected error occurred' });
}

module.exports = errorHandler;
