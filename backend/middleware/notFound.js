function notFound(_request, response) {
  return response.status(404).json({
    success: false,
    message: 'Requested resource not found',
  });
}

module.exports = notFound;
