/* ═══════════════════════════════════════════════════════
   NIMBUS — app.js
   Modules:
     1. Config & State
     2. DOM references
     3. Theme toggle
     4. Animated background (canvas)
     5. Clock
     6. Unit toggle
     7. Search & Geolocation
     8. API helpers
     9. Render: Current weather
    10. Render: Hourly forecast
    11. Render: 5-day forecast
    12. UI helpers
    13. Init
   ═══════════════════════════════════════════════════════ */

/* ── 1. Config & State ────────────────────────────────── */
const API_KEY = '6f4f02b56e205cf3347b7109c62bf0fd'; // ← Replace with your OpenWeatherMap key
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

const state = {
  unit: 'metric',      // 'metric' | 'imperial'
  lastQuery: null,     // { type: 'city'|'coords', value }
  theme: 'dark',
  weatherCode: null,   // current OWM icon code for bg animation
};


/* ── 2. DOM References ───────────────────────────────── */
const $ = id => document.getElementById(id);
const dom = {
  cityInput:     $('cityInput'),
  searchBtn:     $('searchBtn'),
  locateBtn:     $('locateBtn'),
  errorMsg:      $('errorMsg'),
  loading:       $('loading'),
  weatherMain:   $('weatherMain'),
  cityDisplay:   $('cityDisplay'),
  iconDisplay:   $('iconDisplay'),
  tempDisplay:   $('tempDisplay'),
  conditionDisplay: $('conditionDisplay'),
  feelsDisplay:  $('feelsDisplay'),
  statsRow:      $('statsRow'),
  clockDisplay:  $('clockDisplay'),
  dateDisplay:   $('dateDisplay'),
  hourlyRow:     $('hourlyRow'),
  hourlyScroll:  $('hourlyScroll'),
  hourlyLabel:   $('hourlyLabel'),
  forecastRow:   $('forecastRow'),
  forecastLabel: $('forecastLabel'),
  themeToggle:   $('themeToggle'),
  btnC:          $('btnC'),
  btnF:          $('btnF'),
  canvas:        $('bgCanvas'),
};


/* ── 3. Theme Toggle ─────────────────────────────────── */
function initTheme() {
  // Detect system preference
  if (window.matchMedia('(prefers-color-scheme: light)').matches) {
    applyTheme('light');
  }
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  dom.themeToggle.querySelector('.theme-icon').textContent = theme === 'dark' ? '☀️' : '🌙';
}

dom.themeToggle.addEventListener('click', () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  drawBackground(); // refresh canvas colors
});


/* ── 4. Animated Background Canvas ──────────────────── */
const ctx = dom.canvas.getContext('2d');
let particles = [];
let animFrame;

function resizeCanvas() {
  dom.canvas.width  = window.innerWidth;
  dom.canvas.height = window.innerHeight;
}

// Weather-specific particle configs
function getParticleConfig(iconCode) {
  const code = (iconCode || '01d').slice(0, 2);
  const configs = {
    '01': { type: 'stars',  count: 60, color: '#ffe87a', speed: 0.2 },  // clear
    '02': { type: 'clouds', count: 8,  color: '#cde7f7', speed: 0.3 },  // few clouds
    '03': { type: 'clouds', count: 14, color: '#b0cfe0', speed: 0.4 },  // scattered
    '04': { type: 'clouds', count: 18, color: '#8aaabb', speed: 0.5 },  // broken/overcast
    '09': { type: 'rain',   count: 90, color: '#88c8e8', speed: 4.5 },  // shower rain
    '10': { type: 'rain',   count: 60, color: '#aad8f0', speed: 3.5 },  // rain
    '11': { type: 'storm',  count: 40, color: '#c0d8f8', speed: 5 },    // thunderstorm
    '13': { type: 'snow',   count: 70, color: '#e8f4ff', speed: 1.5 },  // snow
    '50': { type: 'mist',   count: 30, color: '#c5d8e8', speed: 0.6 },  // mist
  };
  return configs[code] || configs['01'];
}

function createParticles(iconCode) {
  const cfg = getParticleConfig(iconCode);
  particles = [];
  for (let i = 0; i < cfg.count; i++) {
    particles.push(makeParticle(cfg, true));
  }
  return cfg;
}

function makeParticle(cfg, random = false) {
  const w = dom.canvas.width;
  const h = dom.canvas.height;
  const base = {
    x:     Math.random() * w,
    y:     random ? Math.random() * h : -10,
    color: cfg.color,
    type:  cfg.type,
    speed: cfg.speed,
  };
  switch (cfg.type) {
    case 'rain':
      return { ...base, len: 12 + Math.random() * 10, vx: -1, vy: cfg.speed + Math.random() * 2, alpha: 0.4 + Math.random() * 0.4 };
    case 'snow':
      return { ...base, r: 2 + Math.random() * 3, vx: (Math.random() - 0.5) * 0.5, vy: cfg.speed * 0.4 + Math.random() * 0.6, alpha: 0.5 + Math.random() * 0.4, wobble: Math.random() * Math.PI * 2 };
    case 'clouds':
      return { ...base, y: random ? Math.random() * h * 0.6 : -80, w: 120 + Math.random() * 200, h2: 40 + Math.random() * 60, vx: cfg.speed * (0.5 + Math.random()), vy: 0, alpha: 0.08 + Math.random() * 0.1 };
    case 'stars':
      return { ...base, r: 0.8 + Math.random() * 2, alpha: 0.3 + Math.random() * 0.5, twinkle: Math.random() * Math.PI * 2, speed: 0.01 + Math.random() * 0.02 };
    case 'storm':
      return { ...base, len: 16 + Math.random() * 14, vx: -2, vy: cfg.speed + Math.random() * 3, alpha: 0.3 + Math.random() * 0.5, isLightning: Math.random() < 0.02 };
    case 'mist':
      return { ...base, y: random ? Math.random() * h : Math.random() * h, w: 200 + Math.random() * 300, h2: 60 + Math.random() * 80, vx: cfg.speed * (Math.random() - 0.3), vy: (Math.random() - 0.5) * 0.2, alpha: 0.04 + Math.random() * 0.06 };
    default:
      return base;
  }
}

let currentCfg = null;
let lightningTimer = 0;

function drawBackground() {
  if (!currentCfg) return;
  const w = dom.canvas.width;
  const h = dom.canvas.height;
  ctx.clearRect(0, 0, w, h);

  const isDark = state.theme === 'dark';

  particles.forEach((p, i) => {
    ctx.save();
    ctx.globalAlpha = p.alpha ?? 0.5;

    switch (p.type) {
      case 'rain':
      case 'storm':
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * 4, p.y + p.len);
        ctx.stroke();
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > h + 20 || p.x < -20) particles[i] = makeParticle(currentCfg);
        // Rare lightning flash
        if (p.type === 'storm' && Math.random() < 0.0003) {
          lightningTimer = 4;
        }
        break;

      case 'snow':
        p.wobble += 0.02;
        p.x += Math.sin(p.wobble) * 0.5 + p.vx;
        p.y += p.vy;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        if (p.y > h + 10) particles[i] = makeParticle(currentCfg);
        break;

      case 'clouds':
      case 'mist': {
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.w / 2);
        const col = isDark ? p.color : '#ffffff';
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.w / 2, p.h2 / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        p.x += p.vx;
        p.y += p.vy ?? 0;
        if (p.x > w + p.w) p.x = -p.w;
        if (p.y < -p.h2 || p.y > h + p.h2) p.vy = -p.vy;
        break;
      }

      case 'stars':
        p.twinkle += p.speed;
        const a = 0.3 + 0.3 * Math.sin(p.twinkle);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    ctx.restore();
  });

  // Lightning flash overlay
  if (lightningTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.12 * lightningTimer;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    lightningTimer--;
  }

  animFrame = requestAnimationFrame(drawBackground);
}

function startBackground(iconCode) {
  cancelAnimationFrame(animFrame);
  currentCfg = getParticleConfig(iconCode);
  createParticles(iconCode);
  drawBackground();
}

window.addEventListener('resize', () => { resizeCanvas(); startBackground(state.weatherCode || '01d'); });
resizeCanvas();


/* ── 5. Clock ────────────────────────────────────────── */
function updateClock() {
  const now = new Date();
  dom.clockDisplay.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  dom.dateDisplay.textContent  = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
}
setInterval(updateClock, 1000);
updateClock();


/* ── 6. Unit Toggle ──────────────────────────────────── */
dom.btnC.addEventListener('click', () => {
  if (state.unit === 'metric') return;
  state.unit = 'metric';
  dom.btnC.classList.add('active');
  dom.btnF.classList.remove('active');
  refetch();
});
dom.btnF.addEventListener('click', () => {
  if (state.unit === 'imperial') return;
  state.unit = 'imperial';
  dom.btnF.classList.add('active');
  dom.btnC.classList.remove('active');
  refetch();
});
function refetch() {
  if (!state.lastQuery) return;
  if (state.lastQuery.type === 'city')   fetchByCity(state.lastQuery.value);
  if (state.lastQuery.type === 'coords') fetchByCoords(state.lastQuery.value.lat, state.lastQuery.value.lon);
}


/* ── 7. Search & Geolocation ─────────────────────────── */
dom.searchBtn.addEventListener('click', () => {
  const c = dom.cityInput.value.trim();
  if (c) fetchByCity(c);
});
dom.cityInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const c = dom.cityInput.value.trim(); if (c) fetchByCity(c); }
});
dom.locateBtn.addEventListener('click', () => {
  if (!navigator.geolocation) return showError('Geolocation is not supported by your browser.');
  setLoading(true);
  navigator.geolocation.getCurrentPosition(
    pos => fetchByCoords(pos.coords.latitude, pos.coords.longitude),
    ()  => { setLoading(false); showError('Location access was denied.'); }
  );
});

async function fetchByCity(city) {
  state.lastQuery = { type: 'city', value: city };
  setLoading(true); hideError();
  try {
    const [cur, fore] = await Promise.all([
      apiFetch(`${BASE_URL}/weather?q=${encodeURIComponent(city)}&units=${state.unit}&appid=${API_KEY}`),
      apiFetch(`${BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=${state.unit}&appid=${API_KEY}`),
    ]);
    renderAll(cur, fore);
  } catch (e) {
    showError('City not found. Please check the spelling and try again.');
  } finally {
    setLoading(false);
  }
}

async function fetchByCoords(lat, lon) {
  state.lastQuery = { type: 'coords', value: { lat, lon } };
  setLoading(true); hideError();
  try {
    const [cur, fore] = await Promise.all([
      apiFetch(`${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${state.unit}&appid=${API_KEY}`),
      apiFetch(`${BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${state.unit}&appid=${API_KEY}`),
    ]);
    renderAll(cur, fore);
  } catch (e) {
    showError('Could not retrieve weather for your location.');
  } finally {
    setLoading(false);
  }
}


/* ── 8. API Helper ───────────────────────────────────── */
async function apiFetch(url) {
  const res = await fetch(url);
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.message || `HTTP ${res.status}`);
  }
  return res.json();
}


/* ── 9. Render: Current Weather ──────────────────────── */
function weatherEmoji(iconCode) {
  const map = {
    '01d': '☀️',  '01n': '🌙',
    '02d': '⛅',  '02n': '🌙',
    '03d': '🌥️', '03n': '🌥️',
    '04d': '☁️',  '04n': '☁️',
    '09d': '🌧️', '09n': '🌧️',
    '10d': '🌦️', '10n': '🌧️',
    '11d': '⛈️', '11n': '⛈️',
    '13d': '❄️',  '13n': '❄️',
    '50d': '🌫️', '50n': '🌫️',
  };
  return map[iconCode] || '🌡️';
}

function renderAll(cur, fore) {
  renderCurrent(cur);
  renderHourly(fore);
  renderForecast(fore);
  // Start animated background matching current weather
  state.weatherCode = cur.weather[0].icon;
  startBackground(state.weatherCode);
}

function renderCurrent(d) {
  const sym = state.unit === 'metric' ? '°C' : '°F';
  const windUnit = state.unit === 'metric' ? 'm/s' : 'mph';

  dom.cityDisplay.innerHTML = `${d.name} <small>${d.sys.country}</small>`;
  dom.iconDisplay.textContent = weatherEmoji(d.weather[0].icon);
  dom.tempDisplay.innerHTML = `${Math.round(d.main.temp)}<span class="unit">${sym}</span>`;
  dom.conditionDisplay.textContent = d.weather[0].description;
  dom.feelsDisplay.textContent = `Feels like ${Math.round(d.main.feels_like)}${sym}`;

  dom.statsRow.innerHTML = [
    { icon: '💧', val: `${d.main.humidity}%`,                    lbl: 'Humidity' },
    { icon: '🌬️', val: `${d.wind.speed} ${windUnit}`,           lbl: 'Wind' },
    { icon: '👁️', val: `${(d.visibility / 1000).toFixed(1)} km`, lbl: 'Visibility' },
    { icon: '🔵', val: `${d.main.pressure} hPa`,                 lbl: 'Pressure' },
    { icon: '🌡️', val: `${Math.round(d.main.temp_min)}${sym} / ${Math.round(d.main.temp_max)}${sym}`, lbl: 'Min / Max' },
    { icon: '☁️', val: `${d.clouds.all}%`,                       lbl: 'Cloud Cover' },
  ].map(s => `
    <div class="stat">
      <div class="stat-icon">${s.icon}</div>
      <div class="stat-val">${s.val}</div>
      <div class="stat-lbl">${s.lbl}</div>
    </div>`
  ).join('');

  dom.weatherMain.classList.add('show');
}


/* ── 10. Render: Hourly Forecast ─────────────────────── */
function renderHourly(data) {
  const sym = state.unit === 'metric' ? '°C' : '°F';
  const entries = data.list.slice(0, 12); // next 36 hours (3h intervals)

  dom.hourlyRow.innerHTML = entries.map(item => {
    const date = new Date(item.dt * 1000);
    const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const pop  = item.pop ? Math.round(item.pop * 100) : 0;
    return `
      <div class="hourly-card">
        <div class="hc-time">${time}</div>
        <div class="hc-icon">${weatherEmoji(item.weather[0].icon)}</div>
        <div class="hc-temp">${Math.round(item.main.temp)}${sym}</div>
        ${pop > 0 ? `<div class="hc-pop">💧 ${pop}%</div>` : ''}
      </div>`;
  }).join('');

  dom.hourlyScroll.classList.add('show');
  dom.hourlyLabel.classList.add('show');
}


/* ── 11. Render: 5-Day Forecast ──────────────────────── */
function renderForecast(data) {
  const sym = state.unit === 'metric' ? '°C' : '°F';

  // Group by calendar date, pick representative (noon or first of day)
  const byDate = {};
  data.list.forEach(item => {
    const d = new Date(item.dt * 1000);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!byDate[key]) byDate[key] = [];
    byDate[key].push(item);
  });

  const days = Object.values(byDate).slice(0, 5).map(group => {
    // prefer noon-ish entry
    const noon = group.find(i => new Date(i.dt * 1000).getHours() >= 11) || group[0];
    const high = Math.max(...group.map(i => i.main.temp_max ?? i.main.temp));
    const low  = Math.min(...group.map(i => i.main.temp_min ?? i.main.temp));
    return { item: noon, high, low };
  });

  dom.forecastRow.innerHTML = days.map(({ item, high, low }) => {
    const date = new Date(item.dt * 1000);
    const day  = date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    return `
      <div class="forecast-card">
        <div class="fc-day">${day}</div>
        <div class="fc-icon">${weatherEmoji(item.weather[0].icon)}</div>
        <div class="fc-temps">
          <span class="fc-high">${Math.round(high)}${sym}</span>
          <span class="fc-low">${Math.round(low)}${sym}</span>
        </div>
        <div class="fc-desc">${item.weather[0].description}</div>
      </div>`;
  }).join('');

  dom.forecastRow.classList.add('show');
  dom.forecastLabel.classList.add('show');
}


/* ── 12. UI Helpers ──────────────────────────────────── */
function setLoading(on) {
  dom.loading.classList.toggle('show', on);
}
function showError(msg) {
  dom.errorMsg.textContent = '⚠️  ' + msg;
  dom.errorMsg.classList.add('show');
  dom.weatherMain.classList.remove('show');
  dom.hourlyScroll.classList.remove('show');
  dom.hourlyLabel.classList.remove('show');
  dom.forecastRow.classList.remove('show');
  dom.forecastLabel.classList.remove('show');
}
function hideError() {
  dom.errorMsg.classList.remove('show');
}


/* ── 13. Init ────────────────────────────────────────── */
initTheme();
startBackground('01d'); // default clear sky while waiting
fetchByCity('Amaravati');
