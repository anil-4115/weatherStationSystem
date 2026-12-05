const form = document.querySelector('#form');
const statusBox = document.querySelector('#status');
const recordsBody = document.querySelector('#records');
const metrics = document.querySelector('#metrics');
const search = document.querySelector('#search');
const filter = document.querySelector('#filter');
const cancel = document.querySelector('#cancel');
const title = document.querySelector('#formTitle');
const submit = form.querySelector('[type=submit]');
const icons = { Sunny: '☀️', Cloudy: '☁️', Rainy: '🌧️', Stormy: '⛈️', Foggy: '🌫️', Snowy: '❄️' };
const fields = ['location', 'temperature', 'humidity', 'wind', 'condition'];

let records = [];
let editing = null;
let loadState = 'loading';
let busy = false;

function notice(message, error = false) {
  statusBox.textContent = message;
  statusBox.classList.toggle('error', error);
}

async function api(path = '', options) {
  const response = await fetch('/api/weather' + path, options);
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) {
    throw new Error(body?.message || 'The server could not complete the request.');
  }
  return body;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function conditionLabel(condition) {
  const label = element('span', '');
  const icon = element('span', icons[condition] || '', 'weather-icon');
  icon.setAttribute('aria-hidden', 'true');
  label.append(icon, condition);
  return label;
}

function render() {
  const latest = records[0];
  metrics.replaceChildren();
  for (const [label, value] of [
    ['Total records', loadState === 'ready' ? records.length : '—'],
    ['Latest location', latest?.location || '—'],
    ['Temperature', latest ? `${latest.temperature} °C` : '—'],
    ['Humidity', latest ? `${latest.humidity}%` : '—'],
    ['Wind speed', latest ? `${latest.wind} km/h` : '—'],
    ['Condition', latest ? conditionLabel(latest.condition) : '—']
  ]) {
    const card = element('div', '', 'metric');
    const reading = element('strong', '');
    reading.append(value instanceof Node ? value : String(value));
    card.append(element('small', label), reading);
    metrics.append(card);
  }

  const query = search.value.trim().toLowerCase();
  const visible = records.filter(record =>
    record.location.toLowerCase().includes(query) && (!filter.value || record.condition === filter.value));
  recordsBody.replaceChildren();

  if (loadState !== 'ready' || !visible.length) {
    const messages = { loading: 'Loading observations…', failed: 'Observations could not be loaded.' };
    const message = messages[loadState] ||
      (records.length ? 'No observations match your search and filter.' : 'No observations yet.');
    const row = document.createElement('tr');
    const cell = element('td', message, 'empty');
    cell.colSpan = 7;
    row.append(cell);
    recordsBody.append(row);
    return;
  }

  for (const record of visible) {
    const row = document.createElement('tr');
    const location = element('td', record.location);
    if (record.sample || record.id.startsWith('sample-')) {
      location.append(element('small', 'Sample', 'sample'));
    }
    const condition = element('td', '');
    condition.append(conditionLabel(record.condition));
    row.append(location, element('td', `${record.temperature} °C`),
      element('td', `${record.humidity}%`), element('td', `${record.wind} km/h`),
      condition, element('td', new Date(record.recordedAt).toLocaleString()));

    const actions = document.createElement('td');
    const editButton = element('button', 'Edit', 'secondary');
    const deleteButton = element('button', 'Delete', 'danger');
    for (const button of [editButton, deleteButton]) {
      button.type = 'button';
      button.disabled = busy;
      button.setAttribute('aria-label', `${button.textContent} observation for ${record.location}`);
    }
    editButton.onclick = () => {
      editing = record.id;
      for (const field of fields) form.elements[field].value = record[field];
      title.textContent = 'Edit observation';
      submit.textContent = 'Save changes';
      cancel.hidden = false;
      notice('');
      form.elements.location.focus();
    };
    deleteButton.onclick = async () => {
      if (!confirm(`Delete the observation for ${record.location}?`)) return;
      await mutate('/' + encodeURIComponent(record.id), { method: 'DELETE' }, () => {
        records = records.filter(item => item.id !== record.id);
        if (editing === record.id) reset();
      });
    };
    actions.append(editButton, deleteButton);
    row.append(actions);
    recordsBody.append(row);
  }
}

function reset() {
  editing = null;
  form.reset();
  title.textContent = 'Add observation';
  submit.textContent = 'Save observation';
  cancel.hidden = true;
}

function updateControls() {
  submit.disabled = busy || loadState === 'loading';
  cancel.disabled = busy;
  for (const field of fields) form.elements[field].disabled = busy;
  render();
}

async function load() {
  updateControls();
  try {
    records = (await api()).data;
    loadState = 'ready';
  } catch (error) {
    loadState = 'failed';
    notice(error.message, true);
  } finally {
    updateControls();
  }
}

async function mutate(path, options, apply) {
  busy = true;
  updateControls();
  try {
    const result = await api(path, options);
    apply(result.data);
    if (loadState === 'failed') await load();
    if (loadState === 'ready') notice(result.message);
  } catch (error) {
    notice(error.message, true);
  } finally {
    busy = false;
    updateControls();
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || loadState === 'loading') return;
  const id = editing;
  await mutate(id ? '/' + encodeURIComponent(id) : '', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(new FormData(form)))
  }, record => {
    records = id ? records.map(item => item.id === id ? record : item) : [record, ...records];
    reset();
  });
});

cancel.onclick = reset;
search.oninput = render;
filter.onchange = render;
load();
