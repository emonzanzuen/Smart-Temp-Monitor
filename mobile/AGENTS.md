---
description: Panduan pengembangan aplikasi Expo + TypeScript untuk folder mobile/ pada monorepo Smart-Temp-Monitor.
---

# AGENTS.md — Smart Temp Monitor (`mobile/`)

Panduan ini berlaku khusus untuk workspace aplikasi Mobile & Web di folder `mobile/`.

## 1. Referensi Kontrak Backend & Desain (Read-Only)

- `../README.md` — Kontrak aktual MQTT (`broker.emqx.io`, prefix `smkn1boyolangu/kel1`) dan tabel Supabase (`public.temperature_logs`).
- `../backend/supabase/schema.sql` — Skema kolom & kebijakan RLS database.
- `../docs/mobile/prd_aplikasi_expo_iot_monitoring_suhu.md` — Spesifikasi fitur aplikasi Expo (PRD v1.1).
- `../docs/mobile/milestone_fe_mobile.md` — Daftar fase milestone & pembagian kerja tim FE Mobile.
- `../referensi.html` — Referensi visual tema gelap, warna, dan tata letak.

## 2. Aturan Pengembangan Expo + TypeScript

1. **Cek versi Expo SDK terlebih dahulu:** Baca versi mayor `expo` di `mobile/package.json` sebelum memakai API Expo/React Native baru, lalu rujuk dokumentasi versi terkait (`https://docs.expo.dev/`).
2. **Instalasi Paket:** Selalu gunakan `npx expo install <package>` di dalam `mobile/` agar versi paket sesuai dengan Expo SDK.
3. **Navigasi:** Gunakan **Expo Router** di `mobile/src/app/`. Pisahkan komponen, store, services, utils, dan types di luar folder route.
4. **Native Directories:** Jangan membuat atau mengedit folder `ios/` maupun `android/` secara manual; konfigurasikan lewat `mobile/app.json` dan config plugins.
5. **Cross-Platform First:** Setiap fitur (grafik, MQTT WebSocket, notifikasi, ekspor CSV, layout) wajib berjalan mulus di **Expo Web (mobile viewport)** sekaligus **Expo Go (Android/iOS)**.
6. **Keamanan Kredensial:** Jangan pernah menulis kunci API/password secara *hardcoded* atau meng-commit `.env`. Gunakan variabel `EXPO_PUBLIC_*` dan dokumentasikan di `mobile/.env.example`.

## 3. Verifikasi Sebelum Commit (Jalankan di Dalam `mobile/`)

```powershell
npx tsc --noEmit
npx eslint src/
```
