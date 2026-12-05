const router = require('express').Router();
const { randomUUID } = require('crypto');
const { conditions, validateObservation } = require('../middleware/validation');
const { createStorage } = require('../services/storageService');

const storage = createStorage();
const handle = handler => (req, res, next) => handler(req, res).catch(next);

router.param('id', (req, res, next, id) => {
  if (!/^(?:sample-\d+|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.test(id)) {
    return res.status(400).json({ success: false, message: 'Invalid record identifier' });
  }
  next();
});

function missing(res) {
  return res.status(404).json({ success: false, message: 'Record not found' });
}

router.get('/', handle(async (req, res) => {
  const { search = '', condition = '' } = req.query;
  if (typeof search !== 'string' || typeof condition !== 'string' ||
      (condition && !conditions.includes(condition))) {
    return res.status(400).json({ success: false, message: 'Invalid search or condition filter' });
  }

  const query = search.trim().toLowerCase();
  const data = (await storage.read()).filter(record =>
    record.location.toLowerCase().includes(query) && (!condition || record.condition === condition));
  res.json({ success: true, data });
}));

router.get('/:id', handle(async (req, res) => {
  const record = (await storage.read()).find(item => item.id === req.params.id);
  return record ? res.json({ success: true, data: record }) : missing(res);
}));

router.post('/', validateObservation, handle(async (req, res) => {
  const record = { id: randomUUID(), ...req.observation, recordedAt: new Date().toISOString() };
  await storage.mutate('Add weather observation', data => {
    data.unshift(record);
    return record;
  });
  res.status(201).json({ success: true, message: 'Observation added', data: record });
}));

router.put('/:id', validateObservation, handle(async (req, res) => {
  const record = await storage.mutate('Update weather observation', data => {
    const index = data.findIndex(item => item.id === req.params.id);
    if (index < 0) return null;
    data[index] = { ...data[index], ...req.observation };
    return data[index];
  });
  if (!record) return missing(res);
  res.json({ success: true, message: 'Observation updated', data: record });
}));

router.delete('/:id', handle(async (req, res) => {
  const removed = await storage.mutate('Delete weather observation', data => {
    const index = data.findIndex(record => record.id === req.params.id);
    if (index < 0) return null;
    return data.splice(index, 1)[0];
  });
  if (!removed) return missing(res);
  res.json({ success: true, message: 'Observation deleted' });
}));

module.exports = router;
