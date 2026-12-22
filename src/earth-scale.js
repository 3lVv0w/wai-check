/**
 * WAI SCALE thresholds (5 levels) + Haversine distance + Auto-Serious Mode cutoff.
 */
export const EARTH_SCALE = [
  { max: 0, badge: '🪨 นิ่งสนิท', advice: 'ไม่มีแผ่นดินไหวใกล้พื้นที่ และสภาพดินปกติ' },
  { max: 1, badge: '🏜️ ดินแห้ง / ชุ่มผิดปกติ', advice: 'ไม่มีแรงสั่นสะเทือน แต่ดินแห้งจัดหรือชุ่มน้ำ ควรสังเกตพื้นที่ลาดชัน' },
  { max: 2, badge: '📳 สะเทือนไกล ๆ', advice: 'พบเหตุแผ่นดินไหวระยะไกลหรือฝนสะสม 72 ชม. สูง ติดตามข้อมูลทางการ' },
  { max: 3, badge: '⚠️ เฝ้าระวังแรงสั่นสะเทือน / ดินถล่ม', advice: 'ตรวจสอบความมั่นคงรอบตัว เตรียมพร้อมรับมือและติดตามประกาศจากกองเฝ้าระวังแผ่นดินไหว' },
  { max: 4, badge: '🚨 แจ้งเตือนแผ่นดินไหวรุนแรงใกล้พื้นที่', advice: 'หมอบ กำบัง เกาะแน่น ห่างจากกระจกและสิ่งของหล่นทับ ติดตาม ปภ. 1784 และ 1669' },
];

export const isSeriousMode = (level) => level >= 3;

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function earthLevelIndex({ nearestQuake = null, rain72h = 0, soilMoisture = 0.22, simMag = null } = {}) {
  if (Number.isFinite(simMag)) {
    if (simMag < 2.0) return 0;
    if (simMag < 3.5) return 1;
    if (simMag < 4.5) return 2;
    if (simMag < 5.5) return 3;
    return 4;
  }

  if (nearestQuake && Number.isFinite(nearestQuake.mag) && Number.isFinite(nearestQuake.distKm)) {
    const { mag, distKm, ageHours = 168 } = nearestQuake;
    if (ageHours <= 48 && ((mag >= 6.0 && distKm <= 600) || (mag >= 5.0 && distKm <= 200) || (mag >= 4.5 && distKm <= 80))) {
      return 4;
    }
    if (ageHours <= 72 && ((mag >= 5.0 && distKm <= 500) || (mag >= 4.0 && distKm <= 180))) {
      return 3;
    }
  }

  if (rain72h >= 120) return 3;

  if (nearestQuake && nearestQuake.mag >= 3.5 && nearestQuake.distKm <= 350) return 2;
  if (rain72h >= 60) return 2;

  if ((Number.isFinite(soilMoisture) && (soilMoisture >= 0.38 || soilMoisture <= 0.10)) || nearestQuake) {
    return 1;
  }
  return 0;
}
