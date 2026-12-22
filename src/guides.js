export const GUIDES = {
  goBag: { href: '/guides/go-bag-checklist', emoji: '🎒', title: 'เช็กลิสต์กระเป๋าฉุกเฉิน 72 ชม. (Go-Bag) ที่ควรมีติดบ้าน' },
  condoPrep: { href: '/guides/condo-earthquake-prep', emoji: '🏢', title: 'อยู่คอนโดชั้นสูง เตรียมรับมือแผ่นดินไหวยังไงให้ปลอดภัย' },
  landslide: { href: '/guides/landslide-signs', emoji: '⛰️', title: 'สังเกตสัญญาณเตือนดินโคลนถล่มและน้ำป่าไหลหลาก' },
  powerbank: { href: '/guides/emergency-powerbank', emoji: '🔋', title: 'เลือกพาวเวอร์แบงก์และวิทยุไฟฉายฉุกเฉินเมื่อไฟดับทั้งเมือง' },
};

const GUIDE_BY_LEVEL = [GUIDES.goBag, GUIDES.landslide, GUIDES.condoPrep, GUIDES.condoPrep, GUIDES.goBag];

export const guideForLevel = (level) => GUIDE_BY_LEVEL[Math.min(Math.max(level, 0), GUIDE_BY_LEVEL.length - 1)];
