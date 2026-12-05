const conditions = ['Sunny', 'Cloudy', 'Rainy', 'Stormy', 'Foggy', 'Snowy'];

function validateObservation(req, res, next) {
  const body = req.body || {};
  const errors = [];
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  if (!location || location.length > 100) errors.push('Location must contain 1 to 100 characters');

  const observation = { location, condition: body.condition };
  for (const [field, label, min, max] of [
    ['temperature', 'Temperature', -90, 60],
    ['humidity', 'Humidity', 0, 100],
    ['wind', 'Wind speed', 0, 400]
  ]) {
    const value = body[field];
    const numeric = typeof value === 'number' ||
      (typeof value === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()));
    const number = numeric ? Number(value) : NaN;
    if (!Number.isFinite(number) || number < min || number > max) {
      errors.push(`${label} must be a number between ${min} and ${max}`);
    }
    observation[field] = number;
  }
  if (!conditions.includes(body.condition)) errors.push('Select a valid weather condition');
  if (errors.length) {
    return res.status(400).json({ success: false, message: errors.join('. '), errors });
  }
  req.observation = observation;
  next();
}

module.exports = { conditions, validateObservation };
