const path = require('node:path');
const express = require('express');

function frontendRoutes(
  directory = path.join(__dirname, '../../frontend/dist'),
) {
  const router = express.Router();
  // Missing API responses and images must retain the JSON 404.
  router.use((request, _response, next) => {
    if (/^\/(?:api|uploads)(?:\/|$)/i.test(request.path)) return next('router');
    return next();
  });
  router.use(
    express.static(directory, {
      index: false,
      redirect: false,
      dotfiles: 'deny',
    }),
  );
  router.get('/{*page}', (request, response, next) => {
    if (
      /^\/(?:assets)(?:\/|$)/i.test(request.path) ||
      path.extname(request.path) ||
      !request.get('accept')?.includes('text/html')
    )
      return next();
    response.set('Cache-Control', 'no-cache');
    return response.sendFile(path.join(directory, 'index.html'), (error) => {
      if (!error) return;
      return error.code === 'ENOENT' ? next() : next(error);
    });
  });
  return router;
}

module.exports = frontendRoutes;
