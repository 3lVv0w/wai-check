# Product — WAI CHECK

## Platform

web (static multi-page Vite app, Firebase Hosting)

## Element

🪨 **ดิน / แผ่นดินไหวและเสถียรภาพดิน (Earth, Tremors & Soil Saturation)** — Sibling #4 in the Thai 4-Element Check universe (**NAROK · FOON · PIAK · WAI**).

## Product Purpose

**WAI CHECK** monitors dual ground signals across Thailand's 77 provinces:
1. **Live USGS FDSN Earthquake proximity** (`maxradiuskm=800`, past 7 days, `minmagnitude=2.5`)
2. **72-hour Soil Saturation & Rainfall** (`soil_moisture_0_to_7cm`, `precipitation`) via Open-Meteo

On calm days, it answers *"วันนี้พื้นดินนิ่งแค่ไหน? (หรือเวียนหัวเอง)"*. Whenever real seismic proximity or extreme landslide saturation reaches Level 4–5 (`index >= 3`), **Auto-Serious Mode** automatically strips all humor, vent buttons, and sponsor bars and displays Drop-Cover-Hold instructions + **1784 / 1669 / `earthquake.tmd.go.th`**.

## WAI SCALE (5 Levels)

1. Lv 0: 🪨 นิ่งสนิท
2. Lv 1: 🏜️ ดินแห้ง / ชุ่มผิดปกติ
3. Lv 2: 📳 สะเทือนไกล ๆ
4. Lv 3: ⚠️ เฝ้าระวังแรงสั่นสะเทือน / ดินถล่ม *(Auto-Serious Mode)*
5. Lv 4: 🚨 แจ้งเตือนแผ่นดินไหวรุนแรงใกล้พื้นที่ *(Auto-Serious Mode)*
