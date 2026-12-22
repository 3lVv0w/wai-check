import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import provincePages from '@thai-check/core/vite-province-pages';
import { SITE } from './src/site-config.js';

const REGION_EARTH_CLIMATE = {
  'เหนือ': 'ภาคเหนือมีกลุ่มรอยเลื่อนมีพลังหลายแนว (เช่น แม่จัน พะเยา ปัว เถิน) และพื้นที่ภูเขาสูงชันที่เสี่ยงดินสไลด์เมื่อมีฝนตกสะสม 72 ชั่วโมงเกินเกณฑ์',
  'อีสาน': 'ภาคอีสานตั้งอยู่บนแผ่นหินโคราชที่ค่อนข้างมั่นคง แต่ช่วงหน้าแล้งดินแตกระแหงและพื้นที่ริมฝั่งโขงอาจรับรู้แรงสั่นระยะไกลจากรอยเลื่อนในลาวและเมียนมา',
  'กลาง': 'ภาคกลางเป็นที่ราบลุ่มดินเหนียวอ่อนกรุงเทพฯ (Bangkok Soft Clay) ซึ่งสามารถขยายคลื่นแผ่นดินไหวคาบยาว ทำให้อาคารสูงในเมืองรับรู้แรงโยกจากเหตุแผ่นดินไหวระยะไกลได้ชัดเจน',
  'ตะวันออก': 'ภาคตะวันออกมีพื้นที่ชายฝั่งและแนวภูเขาด้านตะวันออก ช่วงมรสุมควรระวังน้ำป่าและดินเลื่อนไหลบริเวณพื้นที่ลาดชันใกล้เชิงเขา',
  'ตะวันตก': 'ภาคตะวันตกมีแนวรอยเลื่อนศรีสวัสดิ์และเจดีย์สามองค์ รวมถึงเขื่อนขนาดใหญ่และหุบเขาชัน ควรติดตามข้อมูลแผ่นดินไหวและความชื้นดินสม่ำเสมอ',
  'ใต้': 'ภาคใต้ตั้งอยู่ใกล้แนวรอยเลื่อนระนอง-คลองมะรุ่ย และฝั่งทะเลอันดามันใกล้แนวมุดตัวของแผ่นเปลือกโลก ทั้งยังเสี่ยงดินโคลนถล่มในช่วงมรสุมฝนตกหนักสะสม',
};

const pages = [
  'index', 'provinces', 'province', 'earth-safety', 'about', 'advertise', 'disclosure', 'privacy', 'terms',
  'guides', 'guides/go-bag-checklist', 'guides/condo-earthquake-prep', 'guides/landslide-signs', 'guides/emergency-powerbank', '404',
];

const sitemapPages = [
  ['', 'daily', '1.0'],
  ['provinces', 'weekly', '0.9'],
  ['earth-safety', 'monthly', '0.8'],
  ['guides', 'monthly', '0.8'],
  ['guides/go-bag-checklist', 'monthly', '0.8'],
  ['guides/condo-earthquake-prep', 'monthly', '0.8'],
  ['guides/landslide-signs', 'monthly', '0.8'],
  ['guides/emergency-powerbank', 'monthly', '0.8'],
  ['about', 'yearly', '0.5'],
  ['advertise', 'monthly', '0.4'],
  ['disclosure', 'yearly', '0.3'],
  ['privacy', 'yearly', '0.3'],
  ['terms', 'yearly', '0.3'],
];

export default defineConfig({
  server: { port: 8769 },
  preview: { port: 8769 },
  plugins: [
    provincePages({
      siteUrl: SITE.siteUrl,
      siteName: 'WAI CHECK',
      staticPaths: sitemapPages,
      element: 'earth',
      mascotLevel: 1,
      regionNotes: REGION_EARTH_CLIMATE,
      pageTitleFn: (pr) => `${pr.name}แผ่นดินไหวไหมวันนี้? เช็กแรงสั่นสะเทือน & ดินถล่ม — WAI CHECK`,
      jsonLdNameFn: (pr) => `${pr.name}แผ่นดินไหวไหมวันนี้? เช็กแผ่นดินไหวและเสถียรภาพดิน`,
    }),
  ],
  build: {
    rolldownOptions: {
      input: Object.fromEntries(pages.map((name) => [name, resolve(import.meta.dirname, `${name}.html`)])),
    },
  },
});
