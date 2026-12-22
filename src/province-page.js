import './page.js';
import { findProvince } from '@thai-check/core/provinces';
import { renderMascotSvg, mascotLine } from '@thai-check/core/mascot';
import { loadAffiliates, renderAffiliateCards } from '@thai-check/core/affiliates';
import { mountReportWidget, renderNearbyReports } from '@thai-check/core/report';
import { EARTH_SCALE, haversineKm, earthLevelIndex, isSeriousMode } from './earth-scale.js';
import { guideForLevel } from './guides.js';
import { SITE } from './site-config.js';

const main = document.getElementById('provinceMain');
const province = main ? findProvince(main.dataset.provinceId) : null;
if (province) {
  initProvincePage();
}

function initProvincePage() {
  const $ = (id) => document.getElementById(id);
  const track = (name, params) => {
    if (typeof window.gtag === 'function') window.gtag('event', name, { province: province.id, ...params });
  };

  let liveSnapshot = { level: 0, sensor: null };

  function renderCurrent(quakes, rain72h, soilMoisture) {
    const nearest = quakes[0] || null;
    const level = earthLevelIndex({ nearestQuake: nearest, rain72h, soilMoisture });
    liveSnapshot = {
      level,
      sensor: {
        nearest_quake_mag: nearest ? nearest.mag : null,
        nearest_quake_km: nearest ? Math.round(nearest.distKm) : null,
        soil_moisture: Number(soilMoisture.toFixed(2)),
        rain_72h_mm: Number(rain72h.toFixed(1)),
        is_live: true,
      },
    };

    $('liveMag').textContent = nearest ? `M${nearest.mag.toFixed(1)}` : 'นิ่ง';
    $('liveSub').textContent = nearest
      ? `ใกล้สุดห่าง ~${Math.round(nearest.distKm)} กม. • ลึก ${Math.round(nearest.depthKm)} กม. • ดินชื้น ${Math.round(soilMoisture * 100)}%`
      : `ไร้แผ่นดินไหว ≥M2.5 ใน 800 กม. (7 วัน) • ดินชื้น ${Math.round(soilMoisture * 100)}% • ฝน 72 ชม. ${rain72h.toFixed(0)} มม.`;

    const badge = $('liveBadge');
    badge.textContent = EARTH_SCALE[level].badge;
    badge.hidden = false;

    $('liveMascot').innerHTML = renderMascotSvg(province.mascot, level, {
      size: 120, element: 'earth', title: province.mascot.name,
    });
    $('liveSay').textContent = `${province.mascot.name}: “${mascotLine(province.mascot, level, 'earth')}”`;
    $('liveAdvice').textContent = isSeriousMode(level)
      ? `คำแนะนำเร่งด่วน: ${EARTH_SCALE[level].advice}`
      : `สถานะตอนนี้: ${EARTH_SCALE[level].advice}`;

    const guide = guideForLevel(level);
    const guideLink = $('liveGuideLink');
    guideLink.href = guide.href;
    guideLink.textContent = `${guide.emoji} อ่านต่อ: ${guide.title} →`;
    guideLink.onclick = () => track('guide_click', { slot: 'province_live', href: guide.href });
    $('liveGuide').hidden = false;
    document.title = `${province.name} (${EARTH_SCALE[level].badge}) — WAI CHECK`;
  }

  function renderQuakes(quakes) {
    const list = $('quakeList');
    list.replaceChildren();
    if (!quakes.length) {
      list.innerHTML = '<li class="forecast-empty">ไม่พบเหตุแผ่นดินไหว ≥M2.5 ในรัศมี 800 กม. ในรอบ 7 วัน</li>';
      return;
    }
    quakes.slice(0, 6).forEach((q) => {
      const li = document.createElement('li');
      li.className = `quake-row${q.mag >= 4.5 ? ' high' : ''}`;
      li.append(
        Object.assign(document.createElement('span'), { className: 'quake-mag', textContent: `M${q.mag.toFixed(1)}` }),
        Object.assign(document.createElement('span'), { className: 'quake-place', textContent: q.place || 'ไม่ระบุ' }),
        Object.assign(document.createElement('span'), { className: 'quake-meta', textContent: `~${Math.round(q.distKm)} กม.` }),
      );
      list.appendChild(li);
    });
  }

  async function loadGround() {
    const lat = Number(main.dataset.lat);
    const lon = Number(main.dataset.lon);
    const startIso = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 19);
    const usgsUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${lat}&longitude=${lon}&maxradiuskm=800&starttime=${startIso}&minmagnitude=2.5&orderby=time&limit=15`;
    const soilUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=soil_moisture_0_to_7cm,precipitation&past_days=3&forecast_days=1&timezone=Asia%2FBangkok`;

    const [usgsRes, soilRes] = await Promise.allSettled([
      fetch(usgsUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
      fetch(soilUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
    ]);

    if (usgsRes.status !== 'fulfilled' && soilRes.status !== 'fulfilled') {
      $('liveSub').textContent = 'โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชอีกครั้ง';
      return;
    }

    const features = usgsRes.status === 'fulfilled' ? (usgsRes.value?.features || []) : [];
    const quakes = features
      .map((f) => {
        const [qLon, qLat, depthKm = 10] = f.geometry?.coordinates || [];
        const mag = f.properties?.mag;
        const time = f.properties?.time;
        if (!Number.isFinite(qLat) || !Number.isFinite(qLon) || !Number.isFinite(mag)) return null;
        return { mag, distKm: haversineKm(lat, lon, qLat, qLon), depthKm, place: f.properties?.place, time, ageHours: Math.max(0, (Date.now() - time) / 3600e3) };
      })
      .filter(Boolean)
      .sort((a, b) => a.distKm - b.distKm);

    let rain72h = 0;
    let soilMoisture = 0.22;
    if (soilRes.status === 'fulfilled' && soilRes.value?.hourly) {
      for (const v of (soilRes.value.hourly.precipitation || [])) if (Number.isFinite(v)) rain72h += v;
      const hSoil = soilRes.value.hourly.soil_moisture_0_to_7cm || [];
      for (let i = hSoil.length - 1; i >= 0; i--) {
        if (Number.isFinite(hSoil[i])) { soilMoisture = hSoil[i]; break; }
      }
    }

    renderCurrent(quakes, rain72h, soilMoisture);
    renderQuakes(quakes);
  }

  function loadNearby() {
    renderNearbyReports({
      container: $('nearbyReportsFeed'),
      apiBase: SITE.warroomApiUrl,
      element: 'earth',
      lat: Number(main.dataset.lat),
      lon: Number(main.dataset.lon),
      provinceId: province.id,
      onConfirm: () => track('confirm_report', {}),
    });
  }

  async function loadDeals() {
    const { affiliateCards } = await loadAffiliates();
    const shown = renderAffiliateCards($('dealsGrid'), affiliateCards, {
      defaultEmoji: '🪨',
      subIdFor: (card) => `${card.subId || card.id}_${province.id}`,
      onClick: (card, subId) => track('ad_click', { slot: 'province_card', id: card.id, subId }),
    });
    $('dealsPanel').hidden = shown === 0;
  }

  mountReportWidget({
    apiBase: SITE.warroomApiUrl,
    element: 'earth',
    site: 'wai',
    getContext: () => ({
      provinceId: province.id,
      provinceName: province.name,
      lat: Number(main.dataset.lat),
      lon: Number(main.dataset.lon),
      modelLevel: liveSnapshot.level,
      sensorSnapshot: liveSnapshot.sensor,
    }),
    onSubmitted: () => { track('submit_report', {}); loadNearby(); },
  });

  track('province_view', {});
  loadGround();
  loadNearby();
  loadDeals();
}
