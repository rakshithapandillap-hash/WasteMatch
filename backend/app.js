const path = require('node:path');
const express = require('express');
const cors = require('cors');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const materialRoutes = require('./routes/materialRoutes');
const savedMaterialRoutes = require('./routes/savedMaterialRoutes');
const { uploadDirectory } = require('./utils/materialImages');
const dashboardRoutes = require('./routes/dashboardRoutes');
const requirementRoutes = require('./routes/requirementRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const imageOptions = {
  index: false,
  dotfiles: 'deny',
  setHeaders(response) {
    response.setHeader('X-Content-Type-Options', 'nosniff');
  },
};
const app = express();

app.disable('x-powered-by');
if (process.env.TRUST_PROXY_HOPS === '1') app.set('trust proxy', 1);
app.use((_request, response, next) => {
  response.set('X-Content-Type-Options', 'nosniff');
  response.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(cors({ origin: process.env.CLIENT_URL || false, credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use('/api/health', healthRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/saved-materials', savedMaterialRoutes);
app.use(
  '/uploads/materials',
  (request, _response, next) => {
    if (!/^\/[a-f0-9-]{36}\.webp$/.test(request.path))
      return notFound(request, _response);
    return next();
  },
  express.static(uploadDirectory, imageOptions),
  express.static(path.join(__dirname, 'demo/assets'), imageOptions),
);
app.use('/api/requirements', requirementRoutes);
app.use('/api/quotations', require('./routes/quotationRoutes'));
app.use('/api/transactions', require('./routes/transactionRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
if (process.env.NODE_ENV === 'production')
  app.use(require('./routes/frontendRoutes')());
app.use(notFound);
app.use(errorHandler);

module.exports = app;
