---
description: Aturan utama AI Agent untuk monorepo Smart-Temp-Monitor (fokus branch mobile dan pembatasan edit hanya di folder mobile/).
---

# AGENTS.md — Smart Temp Monitor (FE Mobile Workspace)

Dokumen ini adalah panduan wajib bagi semua AI coding agent (Antigravity, Claude Code, Codex, Cursor, Copilot, dll.) yang bekerja di repositori **Smart-Temp-Monitor** pada branch `mobile`.

---

## 1. ATURAN UTAMA: BATAS FOLDER (WAJIB DIPATUHI)

- **HANYA BOLEH MENGUBAH FOLDER `mobile/`**: Semua operasi pembuatan, pengeditan, pemindahan, atau penghapusan file **wajib berada di dalam `mobile/`**.
- **DILARANG MENGUBAH FOLDER/FILE LAIN**:
  - `backend/` (**READ-ONLY**) — Milik tim Backend/IoT (ESP8266 firmware & Supabase).
  - `docs/` (**READ-ONLY**) — Dokumen PRD dan milestone.
  - File di root repositori (`README.md`, `.gitignore`, `referensi.html`, `AGENTS.md`, dll.) (**READ-ONLY**).
- **Pengecualian:** Agen hanya boleh menyentuh file di luar `mobile/` jika pengguna **secara eksplisit menyebutkan nama file/folder tersebut** dalam instruksi (misalnya saat memindahkan folder `expo/` ke `mobile/`).
- Jika suatu tugas membutuhkan perubahan kontrak backend (topik MQTT, skema tabel Supabase, Edge Function), **jangan edit `backend/`** — cukup laporkan kebutuhan perubahan tersebut kepada pengguna.

---

## 2. Referensi Baca-Saja (Read-Only)

Gunakan file berikut hanya sebagai sumber kebenaran (*source of truth*) tanpa mengubahnya:
- `README.md` — Kontrak aktual MQTT (`broker.emqx.io`) dan tabel Supabase (`public.temperature_logs`).
- `backend/supabase/schema.sql` — Skema kolom & kebijakan RLS database.
- `docs/mobile/prd_aplikasi_expo_iot_monitoring_suhu.md` — Spesifikasi fitur aplikasi Expo.
- `docs/mobile/milestone_fe_mobile.md` — Daftar fase milestone dan pembagian kerja 2 developer FE.
- `referensi.html` — Referensi desain UI, warna, dan tata letak.

---

## 3. Aturan Pengembangan Expo + TypeScript (`mobile/`)

1. **Jangan mengandalkan ingatan API Expo lama:** Cek versi mayor `expo` di `mobile/package.json` sebelum memakai API Expo/React Native baru, lalu rujuk dokumentasi versi terkait (`https://docs.expo.dev/`).
2. **Instalasi Paket:** Selalu gunakan `npx expo install <package>` di dalam `mobile/` (bukan `npm install <package>` langsung) agar versi sesuai dengan Expo SDK.
3. **Navigasi:** Gunakan **Expo Router** di `mobile/src/app/` (atau `mobile/app/`). Pisahkan komponen, hooks, store, services, dan types ke luar folder route.
4. **Native Directories:** Jangan membuat atau mengedit folder `ios/` maupun `android/` secara manual; konfigurasikan lewat `app.json` dan config plugins.
5. **Cross-Platform First:** Setiap fitur (grafik, MQTT WebSocket, ekspor CSV, layout) wajib berjalan mulus di **Expo Web (mobile viewport)** sekaligus **Expo Go (Android/iOS)**.
6. **Keamanan Kredensial:** Jangan pernah menulis kunci API/password secara *hardcoded* atau meng-commit `.env`. Gunakan variabel `EXPO_PUBLIC_*` dan dokumentasikan di `mobile/.env.example`.

---

## 4. Perintah Verifikasi (Jalankan di Dalam `mobile/`)

Sebelum menyatakan tugas selesai, jalankan:
```powershell
npx expo lint
npx tsc --noEmit
```
Untuk diagnosa dependensi bila diperlukan:
```powershell
npx expo-doctor
```

---

## 5. Aturan Git & Kolaborasi

- Bekerja hanya di branch `mobile` (atau sub-branch fitur dari `mobile`).
- Jangan push langsung ke branch `main` atau `backend`.
- Sebelum commit, verifikasi lewat `git status` bahwa **hanya file di dalam `mobile/`** yang berubah.
