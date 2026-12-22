import './page.js';
import { MEDIA_KIT } from './site-config.js';
import { EARTH_SCALE, earthLevelIndex, isSeriousMode } from './earth-scale.js';

const STAT_LABELS = [
  ['monthlyUsers', 'ผู้ใช้ต่อเดือน'],
  ['monthlyPageViews', 'การเปิดหน้าต่อเดือน'],
  ['storyCards', 'การ์ด Story ที่ถูกเซฟต่อเดือน'],
  ['mobileShare', 'เข้าชมจากมือถือ'],
];
const stats = STAT_LABELS.filter(([key]) => MEDIA_KIT[key]);
if (stats.length) {
  const box = document.getElementById('adStats');
  stats.forEach(([key, label]) => {
    const el = document.createElement('div');
    el.className = 'kpi';
    el.append(
      Object.assign(document.createElement('b'), { textContent: MEDIA_KIT[key] }),
      Object.assign(document.createElement('span'), { textContent: label }),
    );
    box.appendChild(el);
  });
  if (MEDIA_KIT.asOf) document.getElementById('statsAsOf').textContent = `ข้อมูลจาก Google Analytics ณ ${MEDIA_KIT.asOf}`;
  document.getElementById('statsPanel').hidden = false;
}

/* ---------- Auto-Serious Sponsor Rule Demo (ON on Lv 0–2, OFF on Lv 3–4) ---------- */
const slider = document.getElementById('demoSlider');
const bar = document.getElementById('demoBar');
const off = document.getElementById('demoOff');

function updateDemo() {
  const mag = Number(slider.value);
  const level = earthLevelIndex({ simMag: mag });
  const serious = isSeriousMode(level);
  document.getElementById('demoMag').textContent = `M${mag.toFixed(1)}`;
  document.getElementById('demoBadge').textContent = EARTH_SCALE[level].badge;
  bar.hidden = serious;
  off.hidden = !serious;
  document.getElementById('demoBarTag').textContent = `SPONSORED • ${EARTH_SCALE[level].badge}`;
  document.getElementById('demoBarTitle').textContent = 'แบรนด์ของคุณ: กระเป๋าฉุกเฉิน Go-Bag & ไฟฉายโซลาร์เตรียมพร้อม';
}
slider.addEventListener('input', updateDemo);
updateDemo();
