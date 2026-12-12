require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const mongoose = require('mongoose');
const bootstrap = require('./utils/bootstrap');
const { attachUser, requireAuth } = require('./utils/currentUser');

const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',').map((origin) => origin.trim()).filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true,
}));
app.use(logger('dev'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
// Production: serve the built React app from the same origin as the API.
const clientDist = path.join(__dirname, '../frontend/dist');
app.use(express.static(clientDist));
app.use(attachUser);

app.use('/', require('./routes/index'));
app.use('/api/v1/auth', require('./routes/auth'));

// Public: only the system name, needed by the login page and the browser tab.
app.get('/api/v1/brand', async (req, res, next) => {
  try {
    const { loadSettings } = require('./controllers/masterDataController');
    res.json({ success: true, data: { companyName: (await loadSettings()).companyName } });
  } catch (error) { next(error); }
});

// Every business API is protected. Public registration/login/refresh are mounted above.
app.use('/api/v1', requireAuth);
app.use('/api/v1/users', require('./routes/users'));
app.use('/api/v1/roles', require('./routes/roles'));
app.use('/api/v1/products', require('./routes/products'));
app.use('/api/v1', require('./routes/masterData'));

// Other feature routers can be mounted here once their controllers are included.
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}`, code: 'NOT_FOUND', details: [] });
});

// Any other page URL belongs to the React router.
app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));

app.use((err, req, res, next) => {
  const { HttpError } = require('./utils/http');
  const send = (status, code, message, details = []) => res.status(status).json({ success: false, message, code, details });
  if (err instanceof HttpError) return send(err.status, err.code, err.message, err.details);
  if (err.name === 'CastError') return send(404, 'NOT_FOUND', 'Record does not exist');
  if (err.name === 'ValidationError') return send(400, 'VALIDATION_ERROR', 'Request body, query or path parameters are invalid', Object.values(err.errors ?? {}).map((e) => ({ field: e.path, message: e.message })));
  if (err.code === 11000) return send(409, 'DUPLICATE_RESOURCE', 'A record with the same unique value already exists');
  if (err.type === 'entity.parse.failed') return send(400, 'VALIDATION_ERROR', 'Request body is not valid JSON');
  console.error(err);
  return send(500, 'INTERNAL_ERROR', 'Internal server error');
});

async function start() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/manufacturing-erp-arabic-final-fixes';
  await mongoose.connect(mongoUri);
  console.log('MongoDB Connected');
  await bootstrap();
  const port = Number(process.env.PORT || 5000);
  app.listen(port, () => console.log(`Manufacturing ERP API listening on port ${port}`));
}
if (require.main === module) {
  start().catch((error) => {
    console.error('Startup failed:', error);
    process.exit(1);
  });
}
module.exports = app;