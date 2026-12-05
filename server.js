const express = require('express');
const path = require('path');
const { StorageError } = require('./services/storageService');

const app = express();
const port = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(require('./middleware/logger'));
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'WeatherStation is running' });
});
app.use('/api/weather', require('./routes/weatherRoutes'));
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof StorageError) {
    return res.status(err.status).json({ success: false, message: err.message });
  }
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  const message = {
    400: 'Invalid request body or URL',
    413: 'Request body is too large',
    415: 'Unsupported request encoding'
  }[status] || (status === 500 ? 'Internal server error' : 'Request could not be processed');

  if (status === 500) console.error(err.message);
  res.status(status).json({ success: false, message });
});

app.listen(port, () => console.log(`WeatherStation server listening on port ${port}`));
