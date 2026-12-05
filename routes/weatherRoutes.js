const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { conditions, validateObservation } = require('../middleware/validation');

const file = process.env.WEATHER_DATA_FILE
  ? path.resolve(process.env.WEATHER_DATA_FILE)
  : path.join(__dirname, '../data/weather.json');

function read() {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function save(records) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, JSON.stringify(records, null, 2) + '\n', { flag: 'wx' });
    fs.renameSync(temporary, file);
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
}

router.param('id', (req, res, next, id) => {
  if (!/^(?:sample-\d+|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.test(id)) {
    return res.status(400).json({ success: false, message: 'Invalid record identifier' });
  }
  next();
});

function missing(res) {
  return res.status(404).json({ success: false, message: 'Record not found' });
}

router.get('/', (req, res) => {
  const { search = '', condition = '' } = req.query;
  if (typeof search !== 'string' || typeof condition !== 'string' ||
      (condition && !conditions.includes(condition))) {
    return res.status(400).json({ success: false, message: 'Invalid search or condition filter' });
  }

  const query = search.trim().toLowerCase();
  const data = read().filter(record =>
    record.location.toLowerCase().includes(query) && (!condition || record.condition === condition));
  res.json({ success: true, data });
});

router.get('/:id', (req, res) => {
  const record = read().find(item => item.id === req.params.id);
  return record ? res.json({ success: true, data: record }) : missing(res);
});

router.post('/', validateObservation, (req, res) => {
  const data = read();
  const record = { id: randomUUID(), ...req.observation, recordedAt: new Date().toISOString() };
  data.unshift(record);
  save(data);
  res.status(201).json({ success: true, message: 'Observation added', data: record });
});

router.put('/:id', validateObservation, (req, res) => {
  const data = read();
  const index = data.findIndex(record => record.id === req.params.id);
  if (index < 0) return missing(res);
  data[index] = { ...data[index], ...req.observation };
  save(data);
  res.json({ success: true, message: 'Observation updated', data: data[index] });
});

router.delete('/:id', (req, res) => {
  const data = read();
  const remaining = data.filter(record => record.id !== req.params.id);
  if (remaining.length === data.length) return missing(res);
  save(remaining);
  res.json({ success: true, message: 'Observation deleted' });
});

module.exports = router;
