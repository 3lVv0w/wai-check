import '@thai-check/core/styles/base.css';
import './theme.css';
import { initConsent } from '@thai-check/core/consent';
import { initWebVitals } from '@thai-check/core/web-vitals';
import {
  PROVINCES, REGIONS, DEFAULT_PROVINCE_ID, QUICK_PROVINCE_IDS,
  findProvince, nearestProvince, searchProvinces,
} from '@thai-check/core/provinces';
import { renderMascotSvg, mascotLine } from '@thai-check/core/mascot';
import { loadAffiliates, renderAffiliateCards, withSubId, isLiveCard } from '@thai-check/core/affiliates';
import { createAnalytics, bindInspectorTriggers } from '@thai-check/core/analytics';
import { generateStoryCardCanvas } from '@thai-check/core/story-card';
import { renderElementSwitcher } from '@thai-check/core/elements';
import { mountReportWidget, renderNearbyReports } from '@thai-check/core/report';
import { EARTH_SCALE, haversineKm, earthLevelIndex, isSeriousMode } from './earth-scale.js';
import { SITE } from './site-config.js';

initConsent({ site: SITE, storageKey: 'wai_consent_v1' });
initWebVitals();

const HOME_LEVEL_THEME = [
  {
    bg2: '#141c0d', accent: '#84cc16', glow: 'rgba(132, 204, 22, 0.42)', accentSoft: 'rgba(132, 204, 22, 0.16)',
    roasts: ['พื้นดินนิ่งสนิท ถ้ารู้สึกตึกโยกเช็กก่อนว่าเมื่อกี้ซดกาแฟไปกี่แก้ว', 'ดินนิ่ง ลมสงบ เหมาะกับการพักผ่อนอย่างสบายใจ'],
  },
  {
    bg2: '#211909', accent: '#d97706', glow: 'rgba(217, 119, 6, 0.45)', accentSoft: 'rgba(217, 119, 6, 0.18)',
    roasts: ['ยังไม่มีแรงสั่นสะเทือนใกล้ตัว แต่ความชื้นดินหรือแผ่นดินไหวไกลกำลังขยับ', 'ดินเริ่มแห้งจัดหรือชุ่มสะสม คนอยู่ใกล้เนินเขาคอยสังเกตไว้หน่อย'],
  },
  {
    bg2: '#261408', accent: '#ea580c', glow: 'rgba(234, 88, 12, 0.5)', accentSoft: 'rgba(234, 88, 12, 0.18)',
    roasts: ['มีแผ่นดินไหวระยะไกลหรือฝนสะสมสูง คอยเช็กข้อมูลทางการไว้ด้วย', 'คอนโดชั้นสูงอาจรู้สึกโคมไฟแกว่งเบา ๆ ถ้ามีคลื่นระยะไกลมาถึง'],
  },
  {
    bg2: '#2b0c0c', accent: '#dc2626', glow: 'rgba(220, 38, 38, 0.52)', accentSoft: 'rgba(220, 38, 38, 0.22)',
    roasts: [], // Auto-Serious Mode uses EARTH_SCALE[3].advice
  },
  {
    bg2: '#330808', accent: '#ff1e1e', glow: 'rgba(255, 30, 30, 0.58)', accentSoft: 'rgba(255, 30, 30, 0.24)',
    roasts: [], // Auto-Serious Mode uses EARTH_SCALE[4].advice
  },
];
const LEVELS = EARTH_SCALE.map((level, i) => ({ ...level, ...HOME_LEVEL_THEME[i] }));
const VENT_WORDS = ['ตึกโยกหรือคิดไปเอง!', 'กาแฟแรงไปไหม!', 'โคมไฟแกว่งนิดนึง!', 'พื้นยังนิ่งอยู่นะ!'];

const SEISMO_PATHS = [
  'M35 150 L95 150 L110 146 L125 154 L140 150 L265 150',
  'M35 150 L85 150 L100 140 L115 160 L130 144 L145 156 L160 150 L265 150',
  'M35 150 L75 150 L90 130 L105 170 L120 135 L135 166 L150 142 L165 158 L180 150 L265 150',
  'M35 150 L65 150 L80 116 L95 184 L110 120 L125 180 L140 126 L155 172 L170 138 L185 162 L205 150 L265 150',
  'M35 150 L55 150 L70 98 L85 202 L100 104 L115 196 L130 112 L145 188 L160 120 L175 180 L190 134 L205 166 L220 150 L265 150',
];

const linkedProvince = findProvince(new URLSearchParams(location.search).get('p') || '');
const initialProvince = linkedProvince || findProvince(DEFAULT_PROVINCE_ID);

const state = {
  provinceId: initialProvince.id,
  city: initialProvince.name,
  quakes: [],
  nearestQuake: null,
  rain72h: 4,
  soilMoisture: 0.24,
  simMag: null,
  isLive: false,
  ventCount: 0,
  soundOn: true,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  roast: HOME_LEVEL_THEME[0].roasts[0],
  barDismissed: false,
};

const analytics = createAnalytics({
  storageKey: 'wai_analytics_v1',
  exportFilename: 'wai-analytics.json',
  defaultCity: state.city,
});

function currentLevel() {
  return earthLevelIndex({
    nearestQuake: state.nearestQuake,
    rain72h: state.rain72h,
    soilMoisture: state.soilMoisture,
    simMag: state.simMag,
  });
}

function relThaiTime(ms) {
  const sec = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (sec < 60) return 'เมื่อสักครู่';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ชม.ที่แล้ว`;
  return `${Math.floor(hr / 24)} วันที่แล้ว`;
}

/* ================= ADS & AFFILIATES ================= */
class WaiAds {
  constructor() {
    this.data = {};
    this.seenSlots = new Set();
  }
  async init() {
    this.data = await loadAffiliates();
    this.renderStatic();
    this.updateEarthBar(currentLevel());
    this.observeImpressions();
  }
  showSlot(id, visible) {
    const el = document.getElementById(id);
    if (el) el.hidden = !visible;
  }
  updateEarthBar(level) {
    // Auto-Serious Mode: NEVER show sponsor bar during level 3-4 alerts.
    if (state.barDismissed || isSeriousMode(level)) {
      this.showSlot('sponsorBar', false);
      return;
    }
    const bars = this.data.earthBars || [];
    const bar = bars.find((b) => level >= b.minLevel && level <= b.maxLevel);
    const live = isLiveCard(bar);
    this.showSlot('sponsorBar', live);
    if (!live) return;
    document.getElementById('barTag').textContent = bar.tag;
    document.getElementById('barTitle').textContent = bar.title;
    const cta = document.getElementById('barCta');
    cta.textContent = bar.cta;
    cta.href = withSubId(bar.url, bar.subId);
    cta.onclick = () => analytics.track('ad_click', { slot: 'sponsor_bar', id: bar.id, subId: bar.subId, level });
  }
  renderStatic() {
    const ms = this.data.modalSponsor;
    const msLive = isLiveCard(ms);
    this.showSlot('modalSponsor', msLive);
    if (msLive) {
      document.getElementById('modalSponsorBadge').textContent = ms.badge;
      document.getElementById('modalSponsorTitle').textContent = ms.title;
      const mCta = document.getElementById('modalSponsorCta');
      mCta.textContent = ms.cta;
      mCta.href = withSubId(ms.url, ms.subId);
      mCta.onclick = () => analytics.track('ad_click', { slot: 'modal_sponsor', id: ms.id, subId: ms.subId });
    }
    const btf = this.data.btfBanner;
    const btfLive = isLiveCard(btf);
    this.showSlot('btfBanner', btfLive);
    if (btfLive) {
      document.getElementById('btfBadge').textContent = btf.badge;
      document.getElementById('btfTitle').textContent = btf.title;
      const bCta = document.getElementById('btfCta');
      bCta.textContent = btf.cta;
      bCta.href = withSubId(btf.url, btf.subId);
      bCta.onclick = () => analytics.track('ad_click', { slot: 'btf_banner', id: btf.id, subId: btf.subId });
    }
    const grid = document.getElementById('affGrid');
    grid.replaceChildren();
    const shown = renderAffiliateCards(grid, this.data.affiliateCards, {
      defaultEmoji: '🪨',
      onClick: (card, subId) => analytics.track('ad_click', { slot: 'btf_card', id: card.id, subId }),
    });
    this.showSlot('btfAffPanel', shown > 0);
  }
  observeImpressions() {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting && en.intersectionRatio >= 0.5) {
          const slot = en.target.dataset.adSlot;
          if (slot && !this.seenSlots.has(slot)) {
            this.seenSlots.add(slot);
            analytics.track('ad_impression', { slot, level: currentLevel() });
          }
        }
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('[data-ad-slot]').forEach((el) => io.observe(el));
  }
}
const ads = new WaiAds();

/* ================= AUDIO SYNTH (Deep Seismic Bass Thump) ================= */
let audioCtx = null;
function playSeismicThump() {
  if (!state.soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  } catch {}
}

/* ================= DUST & GROUND WAVE CANVAS (60fps High-DPI) ================= */
const canvas = document.getElementById('particleCanvas');
const ctx = canvas.getContext('2d');
let W = 0;
let H = 0;
let motes = [];
let waves = [];
let rafId = null;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function spawnMote() {
  motes.push({
    x: Math.random() * W,
    y: Math.random() * H,
    vx: (Math.random() - 0.5) * 0.4,
    vy: -0.25 - Math.random() * 0.4,
    r: 1.2 + Math.random() * 2,
    alpha: 0.25 + Math.random() * 0.35,
  });
}

function addGroundWave(x, y) {
  if (state.reducedMotion) return;
  waves.push({ x, y, r: 8, maxR: 90, alpha: 0.65 });
}

window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.modal-backdrop, .consent')) return;
  addGroundWave(e.clientX, e.clientY);
});

function animate() {
  rafId = null;
  if (state.reducedMotion || document.hidden) return;
  ctx.clearRect(0, 0, W, H);

  while (motes.length < 36) spawnMote();
  const level = currentLevel();
  const color = level >= 3 ? '239, 68, 68' : '190, 242, 100';

  for (const m of motes) {
    m.x += m.vx;
    m.y += m.vy;
    if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
    ctx.fillStyle = `rgba(${color}, ${m.alpha})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = waves.length - 1; i >= 0; i--) {
    const wv = waves[i];
    wv.r += 2.6;
    wv.alpha *= 0.93;
    if (wv.r >= wv.maxR || wv.alpha < 0.04) { waves.splice(i, 1); continue; }
    ctx.strokeStyle = `rgba(${color}, ${wv.alpha})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(wv.x, wv.y, wv.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  rafId = requestAnimationFrame(animate);
}

function startParticles() {
  if (state.reducedMotion || document.hidden || rafId !== null) return;
  rafId = requestAnimationFrame(animate);
}
function stopParticles() {
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
  motes = [];
  waves = [];
  ctx.clearRect(0, 0, W, H);
}
function syncMotionState() {
  document.body.classList.toggle('reduced-motion', state.reducedMotion);
  const btn = document.getElementById('motionBtn');
  btn.classList.toggle('active', state.reducedMotion);
  btn.setAttribute('aria-pressed', String(state.reducedMotion));
  if (state.reducedMotion) stopParticles();
  else startParticles();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopParticles();
  else if (!state.reducedMotion) startParticles();
});
syncMotionState();

/* ================= UI UPDATE ================= */
function updateUI(pickNewRoast = true) {
  const level = currentLevel();
  const lv = LEVELS[level];
  const serious = isSeriousMode(level);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--bg-2', lv.bg2);
  rootStyle.setProperty('--accent', lv.accent);
  rootStyle.setProperty('--glow', lv.glow);
  rootStyle.setProperty('--accent-soft', lv.accentSoft);
  document.body.classList.toggle('inferno', level >= LEVELS.length - 1);

  const isSim = Number.isFinite(state.simMag);
  document.getElementById('locLabel').textContent = `${state.city} • ${isSim ? 'จำลองแรงสั่นสะเทือน' : (state.isLive ? 'USGS + ดินจริง' : 'กำลังเตรียมข้อมูล')}`;

  const seismoWave = document.getElementById('seismoWave');
  if (seismoWave) seismoWave.setAttribute('d', SEISMO_PATHS[level] || SEISMO_PATHS[0]);

  let bigText = 'นิ่ง';
  let subText = `ไร้แผ่นดินไหว ≥M2.5 ใน 800 กม. • ดินชื้น ${Math.round(state.soilMoisture * 100)}% • ฝน 72 ชม. ${state.rain72h.toFixed(0)} มม.`;
  if (isSim) {
    bigText = `M${state.simMag.toFixed(1)}`;
    subText = `จำลองแรงสั่นสะเทือน • ${serious ? 'เข้าโหมดแจ้งเตือนจริงจังอัตโนมัติ' : 'สภาวะปกติ/เฝ้าระวัง'}`;
  } else if (state.nearestQuake) {
    bigText = `M${state.nearestQuake.mag.toFixed(1)}`;
    subText = `ห่าง ${Math.round(state.nearestQuake.distKm)} กม. • ลึก ${Math.round(state.nearestQuake.depthKm)} กม. • ดินชื้น ${Math.round(state.soilMoisture * 100)}%`;
  }

  document.getElementById('metricDisplay').textContent = bigText;
  document.getElementById('metricSub').textContent = subText;
  document.getElementById('levelBadge').textContent = lv.badge;

  if (serious) {
    state.roast = lv.advice;
  } else if (pickNewRoast && lv.roasts.length) {
    state.roast = lv.roasts[Math.floor(Math.random() * lv.roasts.length)];
  }
  document.getElementById('roastLine').textContent = state.roast;

  // Enforce Auto-Serious Mode controls
  document.getElementById('seriousAlertCard').hidden = !serious;
  document.getElementById('ventBtn').hidden = serious;
  document.getElementById('heroCtaRow').classList.toggle('serious-single', serious);

  if (isSim) {
    document.getElementById('magSlider').value = String(state.simMag);
  } else if (state.nearestQuake) {
    document.getElementById('magSlider').value = String(Math.min(7, Math.max(0, state.nearestQuake.mag)));
  } else {
    document.getElementById('magSlider').value = '0';
  }

  document.title = `${bigText} ${state.city} (${lv.badge}) — WAI CHECK`;

  ads.updateEarthBar(level);
  renderLevelMeter(level);
  renderMascotCard(level);
  renderElementSwitcher(document.querySelector('[data-element-switcher]'), {
    currentElement: 'wai',
    provinceId: state.provinceId,
  });
}

function renderLevelMeter(level) {
  const text = `ระดับ ${level + 1} จาก ${LEVELS.length}`;
  const meter = document.getElementById('levelMeter');
  meter.setAttribute('aria-label', text);
  meter.querySelectorAll('span').forEach((seg, i) => seg.classList.toggle('on', i <= level));
  document.getElementById('levelMeterText').textContent = text;
  document.querySelectorAll('#ladder li').forEach((li) => {
    const current = Number(li.dataset.level) === level;
    li.classList.toggle('current', current);
    if (current) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
}

function renderQuakeList() {
  const list = document.getElementById('quakeList');
  if (!list) return;
  if (!state.quakes.length) {
    list.innerHTML = '<li class="forecast-empty">ไม่พบเหตุแผ่นดินไหว ≥M2.5 ในรัศมี 800 กม. รอบจังหวัดนี้ช่วง 7 วันที่ผ่านมา</li>';
    return;
  }
  list.replaceChildren(...state.quakes.slice(0, 6).map((q) => {
    const li = document.createElement('li');
    li.className = `quake-row${q.mag >= 4.5 ? ' high' : ''}`;
    li.append(
      Object.assign(document.createElement('span'), { className: 'quake-mag', textContent: `M${q.mag.toFixed(1)}` }),
      (() => {
        const mid = document.createElement('div');
        mid.append(
          Object.assign(document.createElement('div'), { className: 'quake-place', textContent: q.place || 'ไม่ระบุพื้นที่' }),
          Object.assign(document.createElement('div'), { className: 'quake-meta', textContent: `ห่าง ~${Math.round(q.distKm)} กม. • ลึก ${Math.round(q.depthKm)} กม.` }),
        );
        return mid;
      })(),
      Object.assign(document.createElement('span'), { className: 'quake-meta', textContent: relThaiTime(q.time) }),
    );
    return li;
  }));
}

/* ================= PROVINCE MASCOT ================= */
const currentProvince = () => findProvince(state.provinceId) || findProvince(DEFAULT_PROVINCE_ID);
let renderedMascotKey = '';

function renderMascotCard(level) {
  const pr = currentProvince();
  const key = `${pr.id}:${level}`;
  if (key === renderedMascotKey) return;
  const provinceChanged = !renderedMascotKey.startsWith(`${pr.id}:`);
  renderedMascotKey = key;
  const m = pr.mascot;
  if (provinceChanged) renderLadderFaces(pr);
  document.getElementById('hookCity').textContent = pr.name;
  document.getElementById('sliderMascot').textContent = m.name;
  document.getElementById('ladderMascot').textContent = m.name;
  const card = document.getElementById('mascotCard');
  card.style.setProperty('--mascot', m.color);
  document.getElementById('mascotArt').innerHTML = renderMascotSvg(m, level, {
    size: 96,
    element: 'earth',
    title: `${m.name} มาสคอทจังหวัด${pr.name}`,
  });
  document.getElementById('mascotName').textContent = `${m.name} • จ.${pr.name}`;
  document.getElementById('mascotBio').textContent = m.bio;
  document.getElementById('mascotSay').textContent = `“${mascotLine(m, level, 'earth')}”`;
}

let earthController = null;
async function fetchGroundState(lat, lon, cityName) {
  earthController?.abort();
  earthController = new AbortController();
  const { signal } = earthController;
  document.getElementById('locLabel').textContent = `${cityName} • กำลังเช็ก...`;

  const startIso = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 19);
  const usgsUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${lat}&longitude=${lon}&maxradiuskm=800&starttime=${startIso}&minmagnitude=2.5&orderby=time&limit=15`;
  const soilUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=soil_moisture_0_to_7cm,precipitation&past_days=3&forecast_days=1&timezone=Asia%2FBangkok`;

  const [usgsRes, soilRes] = await Promise.allSettled([
    fetch(usgsUrl, { signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
    fetch(soilUrl, { signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
  ]);

  if (usgsRes.status === 'rejected' && usgsRes.reason?.name === 'AbortError') return;
  if (usgsRes.status !== 'fulfilled' && soilRes.status !== 'fulfilled') {
    document.getElementById('locLabel').textContent = `${cityName} • โหลดไม่สำเร็จ ใช้โหมดจำลอง`;
    return;
  }

  const features = usgsRes.status === 'fulfilled' ? (usgsRes.value?.features || []) : [];
  const quakes = features
    .map((f) => {
      const [qLon, qLat, depthKm = 10] = f.geometry?.coordinates || [];
      const mag = f.properties?.mag;
      const time = f.properties?.time;
      if (!Number.isFinite(qLat) || !Number.isFinite(qLon) || !Number.isFinite(mag)) return null;
      const distKm = haversineKm(lat, lon, qLat, qLon);
      const ageHours = Math.max(0, (Date.now() - time) / 3600e3);
      return { id: f.id, mag, distKm, depthKm, place: f.properties?.place, time, ageHours };
    })
    .filter(Boolean)
    .sort((a, b) => a.distKm - b.distKm);

  let rain72h = 0;
  let soilMoisture = 0.22;
  if (soilRes.status === 'fulfilled' && soilRes.value?.hourly) {
    const hPrec = soilRes.value.hourly.precipitation || [];
    const hSoil = soilRes.value.hourly.soil_moisture_0_to_7cm || [];
    for (const v of hPrec) if (Number.isFinite(v)) rain72h += v;
    for (let i = hSoil.length - 1; i >= 0; i--) {
      if (Number.isFinite(hSoil[i])) { soilMoisture = hSoil[i]; break; }
    }
  }

  state.city = cityName;
  state.quakes = quakes;
  state.nearestQuake = quakes[0] || null;
  state.rain72h = rain72h;
  state.soilMoisture = soilMoisture;
  state.simMag = null;
  state.isLive = true;
  renderQuakeList();
  updateUI(true);
}

/* ================= EVENTS ================= */
function setActivePill(id) {
  document.querySelectorAll('.pill[data-province]').forEach((p) => p.classList.toggle('active', p.dataset.province === id));
  document.getElementById('allProvincesBtn').classList.toggle('active', !QUICK_PROVINCE_IDS.includes(id));
}

function selectProvince(id, { label, lat, lon, source = 'pill' } = {}) {
  const pr = findProvince(id);
  if (!pr) return;
  const cityName = label ?? pr.name;
  state.provinceId = pr.id;
  state.city = cityName;
  state.simMag = null;
  setActivePill(pr.id);
  analytics.track('select_province', { city: pr.name, province_id: pr.id, source });
  fetchGroundState(lat ?? pr.lat, lon ?? pr.lon, cityName);
  renderMascotCard(currentLevel());
  renderElementSwitcher(document.querySelector('[data-element-switcher]'), {
    currentElement: 'wai',
    provinceId: pr.id,
  });
  loadNearby();
}

function renderQuickPills() {
  const row = document.getElementById('locRow');
  QUICK_PROVINCE_IDS.map(findProvince).forEach((pr) => {
    const b = document.createElement('button');
    b.className = 'pill';
    b.dataset.province = pr.id;
    b.textContent = pr.name;
    b.addEventListener('click', () => selectProvince(pr.id));
    row.appendChild(b);
  });
  setActivePill(state.provinceId);
}

function renderLadderFaces(pr) {
  document.querySelectorAll('#ladder li').forEach((li) => {
    const lvl = Number(li.dataset.level);
    li.querySelector('.ladder-face').innerHTML = renderMascotSvg(pr.mascot, lvl, { size: 64, element: 'earth' });
  });
}

const picker = { region: '', query: '' };
function renderRegionTabs() {
  const row = document.getElementById('regionRow');
  row.innerHTML = '';
  ['', ...REGIONS].forEach((r) => {
    const b = document.createElement('button');
    b.className = 'pill region-tab' + (r === picker.region ? ' active' : '');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(r === picker.region));
    const count = r ? PROVINCES.filter((p) => p.region === r).length : PROVINCES.length;
    b.textContent = `${r || 'ทั้งหมด'} ${count}`;
    b.addEventListener('click', () => { picker.region = r; renderRegionTabs(); renderProvinceGrid(); });
    row.appendChild(b);
  });
}

function renderProvinceGrid() {
  const grid = document.getElementById('provinceGrid');
  const list = searchProvinces(picker.query, picker.region);
  const level = currentLevel();
  grid.innerHTML = list.length ? '' : '<p class="province-empty">ไม่พบจังหวัดนี้ ลองพิมพ์ใหม่อีกครั้ง</p>';
  list.forEach((pr) => {
    const b = document.createElement('button');
    b.className = 'province-item' + (pr.id === state.provinceId ? ' current' : '');
    b.style.setProperty('--mascot', pr.mascot.color);
    b.innerHTML = `${renderMascotSvg(pr.mascot, level, { size: 58, element: 'earth' })}<span class="pi-name"></span><span class="pi-mascot"></span>`;
    b.querySelector('.pi-name').textContent = pr.name;
    b.querySelector('.pi-mascot').textContent = pr.mascot.name;
    b.addEventListener('click', () => { closeProvincePicker(); selectProvince(pr.id, { source: 'picker' }); });
    grid.appendChild(b);
  });
}

const MODAL_IDS = ['provinceModal', 'shareModal', 'inspectorModal'];
const modalReturnFocus = new Map();
function openModal(id, focusEl) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (!modal.classList.contains('open') && document.activeElement instanceof HTMLElement) {
    modalReturnFocus.set(id, document.activeElement);
  }
  modal.classList.add('open');
  (focusEl || modal.querySelector('button, [href], input'))?.focus();
}
function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal || !modal.classList.contains('open')) return;
  modal.classList.remove('open');
  const prev = modalReturnFocus.get(id);
  modalReturnFocus.delete(id);
  if (prev && document.contains(prev)) prev.focus();
}
MODAL_IDS.forEach((id) => {
  document.getElementById(id)?.addEventListener('click', (e) => {
    if (e.target.id === id) closeModal(id);
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const openId = [...MODAL_IDS].reverse().find((id) => document.getElementById(id)?.classList.contains('open'));
    if (openId) closeModal(openId);
  }
});

function openProvincePicker() {
  renderRegionTabs();
  renderProvinceGrid();
  openModal('provinceModal', document.getElementById('provinceSearch'));
  analytics.track('open_province_picker');
}
function closeProvincePicker() { closeModal('provinceModal'); }

document.getElementById('allProvincesBtn').addEventListener('click', openProvincePicker);
document.getElementById('closeProvinceBtn').addEventListener('click', closeProvincePicker);
document.getElementById('provinceSearch').addEventListener('input', (e) => {
  picker.query = e.target.value;
  renderProvinceGrid();
});

document.getElementById('gpsBtn').addEventListener('click', () => {
  if (!navigator.geolocation) return alert('เบราว์เซอร์ไม่รองรับ GPS');
  analytics.track('check_earth_gps');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      const pr = nearestProvince(lat, lon);
      selectProvince(pr.id, { lat, lon, label: `พิกัดของคุณ (${pr.name})`, source: 'gps' });
    },
    () => alert('ไม่สามารถเข้าถึงพิกัดได้ กรุณาเลือกจังหวัดแทน')
  );
});

let simTimer = null;
document.getElementById('magSlider').addEventListener('input', (e) => {
  const v = Number(e.target.value);
  state.simMag = v;
  state.isLive = false;
  updateUI(true);
  clearTimeout(simTimer);
  simTimer = setTimeout(() => analytics.track('simulate_quake', { mag: v }), 500);
});

document.getElementById('ventBtn').addEventListener('click', (e) => {
  if (isSeriousMode(currentLevel())) return;
  state.ventCount++;
  document.getElementById('ventCount').textContent = `(${state.ventCount})`;
  playSeismicThump();
  addGroundWave(e.clientX || W / 2, e.clientY || H * 0.75);
  if (!state.reducedMotion) {
    document.body.classList.remove('shake');
    void document.body.offsetWidth;
    document.body.classList.add('shake');
  }
  const w = document.createElement('div');
  w.className = 'float-word';
  w.textContent = VENT_WORDS[Math.floor(Math.random() * VENT_WORDS.length)];
  w.style.left = (e.clientX || W / 2) + (Math.random() * 80 - 40) + 'px';
  w.style.top = (e.clientY || H * 0.72) + 'px';
  document.body.appendChild(w);
  setTimeout(() => w.remove(), 950);
  if ([1, 5, 10, 25, 50, 100].includes(state.ventCount)) {
    analytics.track('vent_click', { milestone: state.ventCount, level: currentLevel() });
  }
});

let storyDataUrl = '';
async function generateStoryCard() {
  const level = currentLevel();
  const lv = LEVELS[level];
  const pr = currentProvince();
  const primaryText = Number.isFinite(state.simMag)
    ? `M${state.simMag.toFixed(1)}`
    : (state.nearestQuake ? `M${state.nearestQuake.mag.toFixed(1)}` : 'นิ่ง');
  const subText = state.nearestQuake && !Number.isFinite(state.simMag)
    ? `ห่าง ${Math.round(state.nearestQuake.distKm)} กม. • ดินชื้น ${Math.round(state.soilMoisture * 100)}%`
    : `ความชื้นดิน ${Math.round(state.soilMoisture * 100)}% • ฝน 72 ชม. ${state.rain72h.toFixed(0)} มม.`;

  storyDataUrl = await generateStoryCardCanvas({
    bgTop: '#080605',
    bgMid: lv.bg2,
    bgBottom: '#060403',
    headerText: 'WAI CHECK • วันนี้พื้นดินนิ่งแค่ไหน?',
    headerColor: lv.accent,
    city: state.city,
    primaryText,
    primarySubText: subText,
    badgeText: lv.badge,
    accentColor: lv.accent,
    roastText: state.roast,
    mascot: pr.mascot,
    level,
    element: 'earth',
    provinceName: pr.name,
    footerLine1: isSeriousMode(level) ? 'แจ้งเหตุฉุกเฉิน ปภ. 1784 • การแพทย์ 1669' : `ข้อมูล USGS 800 กม. • กดเช็ก ${state.ventCount} ครั้ง`,
    footerLine2: 'ติดตามแผ่นดินไหวและดินถล่มได้ที่ WAI CHECK',
    textColor: '#faf7f2',
    mutedColor: 'rgba(232, 222, 210, 0.74)',
  });
  document.getElementById('storyPreview').src = storyDataUrl;
}

document.getElementById('shareBtn').addEventListener('click', async () => {
  await generateStoryCard();
  openModal('shareModal', document.getElementById('closeShareBtn'));
  analytics.track('open_share_modal', { city: state.city, level: currentLevel() });
});
document.getElementById('closeShareBtn').addEventListener('click', () => closeModal('shareModal'));
document.getElementById('downloadStoryBtn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = storyDataUrl;
  a.download = `wai-check-lv${currentLevel() + 1}.png`;
  a.click();
  analytics.track('download_story_card', { city: state.city, level: currentLevel() });
});
document.getElementById('copyCaptionBtn').addEventListener('click', async () => {
  const level = currentLevel();
  const lv = LEVELS[level];
  const text = isSeriousMode(level)
    ? `เฝ้าระวังสถานการณ์พื้นที่ ${state.city} (${lv.badge}) ${lv.advice} #WaiCheck`
    : `วันนี้ที่ ${state.city} สถานะพื้นดิน: ${lv.badge} ${state.roast} #ไหวเช็ค #WaiCheck`;
  try { await navigator.clipboard.writeText(text); alert('คัดลอกแคปชันเรียบร้อย!'); } catch { prompt('คัดลอกข้อความนี้:', text); }
  analytics.track('copy_caption', { city: state.city, level });
});

document.getElementById('soundBtn').addEventListener('click', (e) => {
  state.soundOn = !state.soundOn;
  e.currentTarget.querySelector('use').setAttribute('href', state.soundOn ? '#i-sound' : '#i-mute');
  e.currentTarget.setAttribute('aria-pressed', String(state.soundOn));
  e.currentTarget.classList.toggle('active', state.soundOn);
  analytics.track('toggle_sound', { on: state.soundOn });
});
document.getElementById('motionBtn').addEventListener('click', () => {
  state.reducedMotion = !state.reducedMotion;
  syncMotionState();
  analytics.track('toggle_motion', { reduced: state.reducedMotion });
});
document.getElementById('infoBtn').addEventListener('click', () => {
  document.getElementById('infoSection').scrollIntoView({ behavior: 'smooth' });
});
document.getElementById('barClose').addEventListener('click', () => {
  state.barDismissed = true;
  ads.showSlot('sponsorBar', false);
  analytics.track('ad_dismiss', { slot: 'sponsor_bar' });
});

bindInspectorTriggers({ analytics, openModal, closeModal });

function loadNearby() {
  const pr = currentProvince();
  renderNearbyReports({
    container: document.getElementById('nearbyReportsFeed'),
    apiBase: SITE.warroomApiUrl,
    element: 'earth',
    lat: pr.lat,
    lon: pr.lon,
    provinceId: pr.id,
    onConfirm: () => analytics.track('confirm_report', { province: pr.id }),
  });
}

mountReportWidget({
  apiBase: SITE.warroomApiUrl,
  element: 'earth',
  site: 'wai',
  getContext: () => {
    const pr = currentProvince();
    return {
      provinceId: pr.id,
      provinceName: pr.name,
      lat: pr.lat,
      lon: pr.lon,
      modelLevel: currentLevel(),
      sensorSnapshot: {
        nearest_quake_mag: state.nearestQuake ? state.nearestQuake.mag : null,
        nearest_quake_km: state.nearestQuake ? Math.round(state.nearestQuake.distKm) : null,
        soil_moisture: Number(state.soilMoisture.toFixed(2)),
        rain_72h_mm: Number(state.rain72h.toFixed(1)),
        is_live: state.isLive,
      },
    };
  },
  onSubmitted: () => {
    analytics.track('submit_report', { province: state.provinceId });
    loadNearby();
  },
});

/* Init */
renderQuickPills();
renderQuakeList();
updateUI(false);
if (linkedProvince) analytics.track('select_province', { city: linkedProvince.name, province_id: linkedProvince.id, source: 'province_page' });
fetchGroundState(initialProvince.lat, initialProvince.lon, initialProvince.name);
loadNearby();
ads.init();
