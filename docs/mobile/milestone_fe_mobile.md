# Milestone & Pembagian Tugas Tim FE Mobile (2 Orang)
## Smart Temp Monitor — Expo + TypeScript (Web Responsif & Mobile)

- **Branch Kerja:** `mobile`
- **Folder Kerja:** `mobile/`
- **Referensi Utama:**
  - PRD Mobile (v1.1): `docs/mobile/prd_aplikasi_expo_iot_monitoring_suhu.md`
  - Kontrak Backend Aktif: `README.md` & `backend/supabase/schema.sql`
  - Referensi Desain Visual: `referensi.html` *(hanya untuk tema/gaya visual, bukan fitur smart home umum)*
- **Target Selesai:** 24 Desember 2026 (Presentasi: 28–30 Desember 2026)

---

## 1. Struktur Menu Navigasi (Sesuai PRD v1.1)

- **Header Atas (Global):** Nama ruangan/aplikasi, status perangkat (`Online`/`Offline` + *last updated*), dan tombol **Lonceng Notifikasi** (`src/app/notifications.tsx`) dengan badge merah unread.
- **Bottom Navbar (4 Menu Utama — *Floating Pill* gaya `referensi.html`):**
  1. **Tab `Dashboard`** (`src/app/(tabs)/index.tsx`) — Gauge suhu ruangan, kelembapan, quick toggle kipas, status singkat PIR AM312, & banner offline.
  2. **Tab `Grafik`** (`src/app/(tabs)/monitor.tsx`) — Line chart tren suhu + garis *threshold*, filter `15m/1j/24j/7h`, statistik Min/Max/Avg, & detail Sensor PIR AM312 + log gerak.
  3. **Tab `Kontrol`** (`src/app/(tabs)/control.tsx`) — Mode `AUTO`/`MANUAL`, saklar kipas `ON`/`OFF` + konfirmasi MQTT, slider *threshold* (`15–50°C`), `MUTE`/`UNMUTE` buzzer, & info modul `hw`.
  4. **Tab `Riwayat`** (`src/app/(tabs)/history.tsx`) — Tabel/list `temperature_logs` dari Supabase, filter tanggal/status, paginasi, & ekspor `.csv`.

---

## 2. Milestone Bertahap (6 Fase)

### Fase 0: Setup Monorepo, Environment & Design System (Target: 10–11 Des 2026)
**Tujuan:** Menyatukan fondasi proyek Expo di dalam `mobile/` agar kedua developer bisa langsung ngoding paralel tanpa konflik konfigurasi.
- [ ] Pindahkan/konsolidasikan proyek Expo dari `expo/` ke dalam folder `mobile/` (dan hapus folder `expo/` lama jika sudah dipindah).
- [ ] Pasang dependensi inti dengan `npx expo install`: Expo Router, Zustand, `@supabase/supabase-js`, library MQTT (`mqtt` / `paho-mqtt`), ikon (`lucide-react-native` / `@expo/vector-icons`), dan library grafik (`react-native-gifted-charts` / `react-native-svg`).
- [ ] Siapkan `mobile/.env.example` (`EXPO_PUBLIC_MQTT_BROKER_URL`, `EXPO_PUBLIC_MQTT_TOPIC_PREFIX`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
- [ ] Ekstrak *Design Tokens* dari `referensi.html` ke `mobile/src/constants/theme.ts`.
- [ ] Bangun Header global (dengan tombol Lonceng Notifikasi) dan 4 tab Bottom Navbar di `mobile/src/app/(tabs)/_layout.tsx` (`Dashboard`, `Grafik`, `Kontrol`, `Riwayat`).

**Definisi Selesai (DoD):** `npx expo start --web` berjalan tanpa error, 4 tab navigasi + header tampil sesuai tema `referensi.html`, `npx tsc --noEmit` lulus.

---

### Fase 1: Core Data Layer — Types, Store, MQTT & Supabase (Target: 12–14 Des 2026)
**Tujuan:** Aplikasi mampu menerima data sensor *realtime* dari NodeMCU via MQTT (`smkn1boyolangu/kel1/...`) dan membaca riwayat dari Supabase (`public.temperature_logs`).
- [ ] Definisikan interface TypeScript (`SensorPayload`, `TemperatureLog`, `HardwareFlags`, `ControlMode`, `AlertStatus`) di `mobile/src/types/iot.ts`.
- [ ] Bangun Zustand store global (`mobile/src/store/useIotStore.ts`) untuk suhu, kelembapan, PIR, status kipas, mode, threshold, buzzer, `sensor_ok`, status koneksi (`online`/`offline`), `lastUpdated`, dan daftar notifikasi in-app.
- [ ] Implementasikan `mobile/src/services/mqttClient.ts` (`wss://broker.emqx.io:8084/mqtt`, auto-reconnect, subscribe `<prefix>/status` & `<prefix>/sensor`, publish ke `<prefix>/control/*`).
- [ ] Implementasikan `mobile/src/services/supabase.ts` (client + query `temperature_logs` dengan filter rentang waktu, status, & paginasi).
- [ ] Tambahkan mode *mock data* (opsional saat perangkat keras belum menyala) agar UI tetap bisa diuji.

**Definisi Selesai (DoD):** Data MQTT tampil di store secara *realtime* dan query `temperature_logs` mengembalikan data dengan tipe valid.

---

### Fase 2: Fitur Inti Monitoring — Dashboard & Grafik Suhu + PIR AM312 (Target: 15–17 Des 2026)
**Tujuan:** Pengguna dapat memantau kondisi suhu ruangan, kelembapan, dan keberadaan orang secara visual dan *realtime*.
- [ ] **Tab `Dashboard` (`index.tsx`):**
  - Header status `Online`/`Offline` + *last updated* + banner peringatan bila offline > 15 detik atau `sensor_ok: false`.
  - Kartu Gauge Suhu melengkung (gaya `referensi.html`) + badge status (`NORMAL`/`HANGAT`/`PANAS`) & info *threshold* aktif.
  - Grid 2 kolom: Kartu Kelembapan (circular gauge cyan) & Kartu Status Kipas + quick toggle.
  - Kartu ringkas status Sensor PIR AM312.
- [ ] **Tab `Grafik` (`monitor.tsx`):**
  - Line Chart tren suhu + garis *threshold*, filter rentang (`15 Menit`, `1 Jam`, `24 Jam`, `7 Hari`), tooltip interaktif, & statistik Min / Max / Rata-rata.
  - Modul **Sensor PIR AM312**: status *Ada Orang Terdeteksi* (animasi pulse) vs *Ruangan Kosong*, waktu terakhir terdeteksi, & daftar 5–10 log gerak terbaru.

**Definisi Selesai (DoD):** Tab Dashboard dan Grafik memperbarui data otomatis tanpa *refresh* di Expo Web dan Expo Go.

---

### Fase 3: Kontrol Kipas & Pusat Notifikasi (Target: 18–20 Des 2026)
**Tujuan:** Pengguna dapat mengontrol kipas/threshold/buzzer dua arah ke NodeMCU dan memantau peringatan sistem + Bot Telegram.
- [ ] **Tab `Kontrol` (`control.tsx`):**
  - Pemilih mode `AUTO` / `MANUAL` (mempertahankan status kipas saat pindah ke `MANUAL`).
  - Saklar Kipas `ON` / `OFF` (aktif saat `MANUAL`) dengan *loading state* menunggu konfirmasi balik MQTT.
  - Pengaturan *Threshold* suhu (`15.0°C–50.0°C`, default `30.0°C`) dengan slider/stepper + tombol Simpan.
  - Kontrol `MUTE` / `UNMUTE` Buzzer alarm & ringkasan status modul hardware (`hw`).
- [ ] **Header `Notifikasi` (`notifications.tsx`):**
  - Daftar notifikasi in-app (`Info`, `Warning`, `Critical`) untuk suhu `PANAS`, device offline/online, dan otomatisasi kipas.
  - Fitur *Tandai Semua Sudah Dibaca* & titik merah badge unread di ikon Lonceng header.
  - Status peringatan Bot Telegram & tombol **Tes Kirim Bot Telegram** untuk demo.

**Definisi Selesai (DoD):** Perintah mode, kipas, threshold, dan buzzer terkirim ke broker MQTT dan UI tersinkron dengan balasan perangkat.

---

### Fase 4: Riwayat Data & Ekspor CSV Lintas Platform (Target: 21–22 Des 2026)
**Tujuan:** Pengguna dapat menelusuri riwayat suhu di Supabase dan mengunduh laporan `.csv`.
- [ ] **Tab `Riwayat` (`history.tsx`):**
  - Daftar/tabel log `temperature_logs` (`Waktu`, `Suhu`, `Kelembapan`, `Status Kipas`, `Status Suhu`).
  - Filter rentang tanggal (`Hari Ini`, `7 Hari Terakhir`, `Custom`) dan filter status (`Semua`, `PANAS`, `HANGAT`, `NORMAL`).
  - Paginasi / tombol *Muat Lebih Banyak*.
- [ ] **Ekspor CSV (`mobile/src/services/csvExport.ts`):**
  - Konversi data terfilter menjadi `.csv` (`created_at,temperature,humidity,relay_status,alert_status`).
  - **Expo Web:** Unduh langsung `riwayat-suhu-YYYYMMDD.csv` (Blob download).
  - **Mobile (Expo Go):** Simpan sementara via `expo-file-system` + bagikan via `expo-sharing`.

**Definisi Selesai (DoD):** File `.csv` berhasil diunduh di browser HP/laptop dan terbuka rapi di Excel / Google Sheets.

---

### Fase 5: Integrasi Akhir, QA, Build Web & Deployment (Target: 23–24 Des 2026)
**Tujuan:** Aplikasi stabil, responsif di HP, bebas error, dan sudah *live* di HTTPS publik untuk presentasi.
- [ ] Uji integrasi end-to-end dengan perangkat NodeMCU + EMQX + Supabase + Bot Telegram bersama tim Backend.
- [ ] Uji responsivitas layar smartphone (360px–430px) dan layar laptop presentasi.
- [ ] Uji *edge case*: putus jaringan (auto-reconnect), NodeMCU mati (LWT offline banner), `sensor_ok: false`, data Supabase kosong.
- [ ] Jalankan validasi kualitas di `mobile/`: `npx expo lint`, `npx tsc --noEmit`, dan `npx expo-doctor`.
- [ ] Build & deploy Expo Web (`npx expo export --platform web`) ke Vercel / Netlify.
- [ ] Perbarui `mobile/README.md` dengan panduan instalasi, konfigurasi `.env`, dan link demo web.

**Definisi Selesai (DoD):** Link web HTTPS aktif dan dapat diakses dari browser HP saat presentasi (28–30 Desember 2026).

---

## 3. Pembagian Per Fitur untuk 2 Developer FE Mobile

Pembagian dirancang **berdasarkan menu navbar dan kepemilikan file di dalam `mobile/`** (masing-masing 2 tab Bottom Navbar) agar beban seimbang 50/50 dan minim *merge conflict*:

| Aspek | FE Dev 1 (Realtime, Dashboard & Kontrol) | FE Dev 2 (UI System, Grafik, Riwayat & Notifikasi) |
| :--- | :--- | :--- |
| **Menu Navbar yang Dimiliki** | **Tab `Dashboard`** & **Tab `Kontrol`** | **Tab `Grafik`**, **Tab `Riwayat`**, & **Header `Notifikasi`** |
| **Fase 0 (Setup)** | Konsolidasi `expo/` ke `mobile/`, instalasi package Expo, `.env.example`, & root `src/app/_layout.tsx` | Ekstrak Design Token `referensi.html` ke `src/constants/theme.ts`, Header global, & Bottom Navbar `src/app/(tabs)/_layout.tsx` |
| **Fase 1 (Data Layer)** | `src/types/iot.ts`, `src/store/useIotStore.ts`, `src/services/mqttClient.ts` (realtime + reconnect) | `src/services/supabase.ts` (query `temperature_logs`, filter, paginasi) & helper format tanggal/angka (`src/utils/`) |
| **Fase 2 (Monitoring)** | **Tab `Dashboard`** (`(tabs)/index.tsx`) + `TempGauge`, `HumidityRing`, `QuickFanCard`, `OfflineBanner` | **Tab `Grafik`** (`(tabs)/monitor.tsx`) + `TempChart`, `StatsSummary`, `PirStatusCard`, `PirActivityLog` |
| **Fase 3 (Kontrol & Notif)** | **Tab `Kontrol`** (`(tabs)/control.tsx`) + `ModeSelector`, `FanSwitch`, `ThresholdSlider`, `BuzzerToggle`, `HardwareStatusCard` | **Header `Notifikasi`** (`notifications.tsx`) + `NotificationItem`, badge unread di Lonceng, & tombol Tes Bot Telegram |
| **Fase 4 (Riwayat & CSV)** | Review integrasi kontrol + bantu uji *edge case* MQTT & koneksi offline | **Tab `Riwayat`** (`(tabs)/history.tsx`), filter tanggal/status, paginasi, & `src/services/csvExport.ts` |
| **Fase 5 (QA & Deploy)** | Build & deploy Vercel/Netlify, uji E2E bersama tim Backend (NodeMCU + MQTT) | QA tampilan responsif HP/Web, uji ekspor CSV di HP & browser, serta lengkapi `mobile/README.md` |

### Aturan Sinkronisasi Harian (2 Dev FE)
1. **Sync Kontrak di Hari 1 Fase 1:** FE Dev 1 membuat `mobile/src/types/iot.ts` dan langsung push ke `mobile` sebelum FE Dev 2 mulai membuat query Supabase & komponen grafik.
2. **Pull Sebelum Kerja:** Biasakan `git pull origin mobile` setiap awal sesi dan sebelum `git push`.
3. **Pisahkan Kepemilikan File:** Hindari mengedit file halaman milik rekan secara bersamaan; jika butuh komponen bersama, buat file terpisah di `mobile/src/components/`.
4. **Cek Sebelum Push:** Jalankan `npx tsc --noEmit` dan `npx expo lint` di folder `mobile/` agar tidak mematahkan build rekan satu tim.
