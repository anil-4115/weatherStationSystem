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
  const hero = document.querySelector('#latestReading');
  if (hero) {
    hero.replaceChildren();
    if (latest) {
      hero.append(element('strong', latest.temperature + ' °C'), element('span', (icons[latest.condition] || '') + ' ' + latest.condition + ' · ' + latest.location + (latest.sample || latest.id.startsWith('sample-') ? ' · Sample' : ' · Latest recorded')));
    } else {
      hero.append(element('span', loadState === 'loading' ? 'Loading readings…' : 'No readings available'));
    }
  }
  const art = document.querySelector('#weatherArt');
  if (art) art.textContent = latest ? (icons[latest.condition] || '☁️') : '☁️';
  const stamp = document.querySelector('#readingTime');
  if (stamp) stamp.textContent = latest ? 'Recorded · ' + new Date(latest.recordedAt).toLocaleString() : 'Awaiting observations';
  const count = document.querySelector('#recordCount');
  if (count) count.textContent = loadState === 'ready' ? records.length + ' stored observations' : 'Loading station data';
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
    const symbols = {'Total records':'▤','Latest location':'⌖','Temperature':'♨','Humidity':'◉','Wind speed':'≋','Condition':'☀'};
    const mark = element('span', symbols[label], 'metric-icon');
    mark.setAttribute('aria-hidden','true');
    card.append(mark, element('small', label), reading);
    metrics.append(card);
  }

  renderVisuals(latest);
  const query = search.value.trim().toLowerCase();
  const visible = records.filter(record =>
    record.location.toLowerCase().includes(query) && (!filter.value || record.condition === filter.value));
  const results = document.querySelector('#resultCount');
  if (results) results.textContent = loadState === 'ready' ? visible.length + ' of ' + records.length + ' observations' : '';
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
const themeToggle = document.querySelector('#themeToggle');
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  if (!themeToggle) return;
  themeToggle.textContent = theme === 'dark' ? '☀ Light mode' : '☾ Dark mode';
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
}
let savedTheme;
try { savedTheme = localStorage.getItem('weatherstation-theme'); } catch {}
setTheme(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
if (themeToggle) themeToggle.onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(next);
  try { localStorage.setItem('weatherstation-theme', next); } catch {}
};
const refresh = document.querySelector('#refreshData');
if (refresh) refresh.onclick = async () => {
  if (busy || loadState === 'loading') return;
  refresh.disabled = true;
  loadState = 'loading';
  try { await load(); if (loadState === 'ready') notice('Observations refreshed'); }
  finally { refresh.disabled = false; }
};
load();

function renderVisuals(latest) {
  const chart = document.querySelector('#temperatureChart');
  const gauges = document.querySelector('#stationGauges');
  if (!chart || !gauges) return;
  chart.replaceChildren(); gauges.replaceChildren();
  const points = latest ? records.filter(r => r.location.toLowerCase() === latest.location.toLowerCase() && Number.isFinite(Number(r.temperature))).slice(0,10).reverse() : [];
  if (points.length < 2) {
    chart.append(element('p', 'Add at least two observations for the same location to see a temperature trend.', 'empty'));
  } else {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 440 170');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label','Recorded temperature trend for '+latest.location);
    const values = points.map(r=>Number(r.temperature));
    const min = Math.min(...values)-2, max = Math.max(...values)+2;
    const xy = values.map((v,i)=>[42+i*370/(values.length-1), 130-(v-min)/(max-min)*105]);
    function shape(tag,attrs,text) {const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;svg.append(n);return n;}
    for(let i=0;i<4;i++){const y=25+i*35;shape('line',{x1:42,y1:y,x2:412,y2:y,class:'chart-grid'});shape('text',{x:0,y:y+4},(max-i*(max-min)/3).toFixed(0)+'°');}
    shape('polyline',{points:xy.map(p=>p.join(',')).join(' '),class:'chart-line'});
    xy.forEach(([x,y],i)=>{const c=shape('circle',{cx:x,cy:y,r:4,fill:'#a3f3ff'});const t=document.createElementNS(ns,'title');t.textContent=values[i]+' °C · '+new Date(points[i].recordedAt).toLocaleString();c.append(t);});
    shape('text',{x:42,y:155},'Earlier');shape('text',{x:412,y:155,'text-anchor':'end'},'Latest');
    chart.append(svg);
  }
  if(!latest){gauges.append(element('p','No readings available.','empty'));return;}
  for(const [label,value,max,unit] of [['Humidity',latest.humidity,100,'%'],['Wind speed',latest.wind,400,' km/h']]){
    const row=element('div','','gauge-row'), head=element('div','','gauge-label'), track=element('div','','gauge-track'), fill=element('div','','gauge-fill');
    head.append(element('span',label),element('strong',value+unit));
    fill.style.width=Math.max(0,Math.min(100,Number(value)/max*100))+'%';
    track.append(fill);row.append(head,track);gauges.append(row);
  }
  gauges.append(element('p','Latest recorded observation · '+latest.location,'chart-caption'));
}
