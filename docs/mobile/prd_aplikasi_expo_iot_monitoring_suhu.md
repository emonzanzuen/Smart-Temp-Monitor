# Product Requirements Document (PRD)
## Aplikasi Monitoring & Otomatisasi Suhu IoT (Expo + TypeScript)

* **Versi Dokumen:** 1.1 (Diperbarui: Penentuan Menu Navbar, Design Token `referensi.html`, Sinkronisasi Kontrak Backend, & Pembagian Fitur 2 Developer FE)
* **Platform Target:** Web Responsif Smartphone (Expo Web — *wajib tugas*) & Mobile Android/iOS (Expo Go)
* **Integrasi Hardware:** NodeMCU ESP8266 + Board Bluino Starter Shield (DS18B20, DHT11, PIR AM312, Relay 5V + Kipas, Buzzer, OLED/LCD)
* **Target Selesai:** 24 Desember 2026 (Presentasi: 28–30 Desember 2026)

---

## Daftar Isi
1. [Ringkasan Produk](#1-ringkasan-produk)
2. [Tech Stack & Arsitektur Sistem](#2-tech-stack--arsitektur-sistem)
3. [Sistem Desain & Tema (Referensi Visual `referensi.html`)](#3-sistem-desain--tema-referensi-visual-referensihtml)
4. [Struktur Navigasi & Menu Navbar](#4-struktur-navigasi--menu-navbar)
5. [Spesifikasi Fitur Aplikasi](#5-spesifikasi-fitur-aplikasi)
   - [5.1 Dashboard (Tab 1)](#51-dashboard-tab-1)
   - [5.2 Grafik Suhu & Sensor PIR AM312 (Tab 2)](#52-grafik-suhu--sensor-pir-am312-tab-2)
   - [5.3 Kontrol Kipas & Otomatisasi (Tab 3)](#53-kontrol-kipas--otomatisasi-tab-3)
   - [5.4 Riwayat & Ekspor Data (Tab 4)](#54-riwayat--ekspor-data-tab-4)
   - [5.5 Pusat Notifikasi (Header Lonceng)](#55-pusat-notifikasi-header-lonceng)
6. [Pembagian Fitur untuk 2 Developer FE Mobile](#6-pembagian-fitur-untuk-2-developer-fe-mobile)
7. [Kontrak Data (MQTT & Database Supabase)](#7-kontrak-data-mqtt--database-supabase)
8. [Struktur Folder Proyek](#8-struktur-folder-proyek)
9. [Kebutuhan Teknis, Non-Fungsional & Deployment](#9-kebutuhan-teknis-non-fungsional--deployment)

---

## 1. Ringkasan Produk

Aplikasi ini adalah antarmuka monitoring dan kontrol perangkat IoT berbasis **Expo + TypeScript** yang berjalan dari satu basis kode (*single codebase*) untuk menghasilkan **Aplikasi Web responsif di smartphone** (memenuhi syarat utama tugas) sekaligus dapat dijalankan sebagai **aplikasi mobile** melalui Expo Go.

### Tujuan Utama
* Menampilkan data suhu, kelembapan, dan status deteksi keberadaan orang (PIR AM312) secara *realtime* melalui protokol **MQTT**.
* Menyediakan kontrol kipas jarak jauh (Mode Otomatis & Manual) serta pengaturan batas suhu (*threshold*) tanpa mengunggah ulang kode ke NodeMCU.
* Menyimpan riwayat pembacaan sensor ke database **Supabase**, mengirim peringatan ke **Bot Telegram**, dan menyediakan fitur **ekspor data (CSV)** untuk pelaporan.

---

## 2. Tech Stack & Arsitektur Sistem

Seluruh *stack* yang dipilih menggunakan layanan dan pustaka **100% gratis**.

| Kategori | Teknologi / Library | Fungsi |
| :--- | :--- | :--- |
| **Framework Utama** | **Expo (SDK terbaru) + React Native** | Basis aplikasi lintas platform (Expo Web + Expo Go). |
| **Bahasa Pemrograman** | **TypeScript (`strict: true`)** | Keamanan tipe data untuk payload MQTT, database, dan komponen UI. |
| **Navigasi** | **Expo Router** | Navigasi berbasis folder (*bottom tabs* di HP & responsif di web). |
| **Styling** | **NativeWind (Tailwind CSS)** atau `StyleSheet` | Implementasi tema dan tata letak responsif agar cocok dengan `referensi.html`. |
| **State Management** | **Zustand** | Menyimpan state *realtime* dari MQTT (suhu, status PIR, status kipas, status koneksi). |
| **Komunikasi IoT** | **MQTT over WebSockets (`wss://`)** via `mqtt` / `paho-mqtt` | Koneksi *realtime* dua arah antara Expo App dan NodeMCU melalui **EMQX Broker**. |
| **Backend & Database** | **Supabase (`@supabase/supabase-js`)** | Database PostgreSQL (riwayat sensor & pengaturan), REST API, dan Edge Functions. |
| **Grafik Suhu** | **react-native-gifted-charts** / **react-native-svg** | Menampilkan grafik garis suhu interaktif yang berjalan mulus di Web dan Android. |
| **Ekspor File** | **Blob Download (Web)** & `expo-file-system` + `expo-sharing` (Mobile) | Mengunduh atau membagikan file riwayat `.csv` siap buka di Excel. |
| **Ikon** | **lucide-react-native** atau `@expo/vector-icons` | Ikon konsisten untuk suhu, kipas, sensor gerak, notifikasi, dan ekspor. |
| **Notifikasi Eksternal** | **Telegram Bot API** (via Supabase Edge Function) | Mengirim pesan peringatan otomatis saat suhu melewati batas atau kondisi darurat. |
| **Hosting Web** | **Vercel / Netlify** | *Deploy* hasil `npx expo export --platform web` agar bisa diakses lewat browser HP. |

### Alur Komunikasi Data
```text
[NodeMCU + Bluino] ──(MQTT)──► [EMQX Broker] ◄──(WSS)──► [Expo App (Web & Mobile)]
        │                           │                               ▲
        │ (HTTP POST / Webhook)     │                               │ (@supabase/supabase-js)
        ▼                           ▼                               │
              [Supabase PostgreSQL + Edge Functions] ───────────────┘
                                │
                                ▼
                         [Bot Telegram]
```

---

## 3. Sistem Desain & Tema (Referensi Visual `referensi.html`)

> **Penting:** File `referensi.html` **hanya digunakan sebagai referensi desain visual** (tema gelap modern, gaya kartu, gradasi busur suhu, circular gauge kelembapan, toggle pill, dan *floating pill bottom navbar*). Aplikasi ini adalah **Smart Temp Monitor** (monitoring & otomatisasi suhu ruangan berbasis IoT), **bukan** aplikasi *smart home* multi-perangkat (tidak ada kontrol lampu ruangan, AC multi-mode Cool/Heat, atau multi-ruangan).

| Token (`src/constants/theme.ts`) | Nilai dari `referensi.html` | Peruntukan |
| :--- | :--- | :--- |
| `colors.background` | `#121316` (outer web `#0B0C0E`) | Warna latar utama layar aplikasi |
| `colors.surface` | `#1C1E23` (border `rgba(255,255,255,0.055)`) | Warna kartu (*card*) utama dan header |
| `colors.surfaceElevated` | `#262930` / `#282C35` | Tombol ikon, tab aktif navbar, dan mode aktif |
| `colors.navbarBg` | `#1A1C21` | Latar *floating pill bottom navbar* |
| `colors.primary` | `#6495ED` | Ikon tab aktif & aksen interaktif utama |
| `colors.humidityAccent` | `#1EE3CF` | Circular gauge kelembapan & aksen cyan |
| `colors.fanActive` | `#FFD015` | Aksen saklar kipas aktif (*glow* kuning/amber) |
| `colors.textPrimary` / `textMuted` | `#FFFFFF` / `#8E929B` | Teks utama & label sekunder |
| `colors.statusNormal` | `#7BE85B` / `#18E0D1` | Indikator suhu `NORMAL` & perangkat `Online` |
| `colors.statusWarning` | `#FFC815` / `#FF6B00` | Indikator suhu `HANGAT` & PIR mendeteksi orang |
| `colors.statusDanger` | `#FF331F` / `#FF3B30` | Indikator suhu `PANAS` (*overheat*), dot notif, & `Offline` |
| `typography` & `radius` | Font `Inter`, card `26–28px`, pill `999px` | Konsistensi bentuk komponen di Web & Mobile |

---

## 4. Struktur Navigasi & Menu Navbar

Aplikasi menggunakan **4 Menu Utama di Bottom Navbar** (gaya *floating pill* seperti `referensi.html`) ditambah **1 Menu Sekunder di Header** agar navigasi ringkas, fokus pada monitoring & otomatisasi suhu ruangan, serta nyaman di layar smartphone:

| Lokasi | Menu / Tab | Route Expo Router | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| **Header (Kanan Atas)** | **Notifikasi** *(Ikon Lonceng + badge merah)* | `src/app/notifications.tsx` | Pusat peringatan suhu panas, perangkat offline/online, & tes Bot Telegram |
| **Bottom Navbar 1** | **Dashboard** *(Ikon Home)* | `src/app/(tabs)/index.tsx` | Ringkasan realtime suhu, kelembapan, kipas, PIR, & status koneksi NodeMCU |
| **Bottom Navbar 2** | **Grafik** *(Ikon Activity / Chart)* | `src/app/(tabs)/monitor.tsx` | Grafik tren suhu + garis *threshold*, statistik Min/Max/Avg, & detail Sensor PIR AM312 |
| **Bottom Navbar 3** | **Kontrol** *(Ikon Sliders / Fan)* | `src/app/(tabs)/control.tsx` | Mode `AUTO`/`MANUAL`, saklar kipas, pengatur batas suhu (*threshold*), & mute buzzer |
| **Bottom Navbar 4** | **Riwayat** *(Ikon Calendar / History)* | `src/app/(tabs)/history.tsx` | Tabel/daftar log suhu dari Supabase, filter tanggal/status, & ekspor `.csv` |

---

## 5. Spesifikasi Fitur Aplikasi

### 5.1 Dashboard (Tab 1)
Halaman utama yang merangkum kondisi suhu ruangan dan status otomatisasi secara *realtime* dalam satu layar.
* **Header Status Perangkat:** Judul `Smart Temp Monitor`, badge status koneksi NodeMCU (`Online` / `Offline`), waktu pembaruan terakhir (*last updated*), serta tombol **Lonceng Notifikasi** dengan titik merah bila ada peringatan belum dibaca.
* **Banner Peringatan Koneksi:** Muncul otomatis jika NodeMCU `offline` > 15 detik atau `sensor_ok: false`.
* **Kartu Gauge Suhu Utama:** Menampilkan suhu aktual ruangan (`°C`) menggunakan busur gradasi bergaya `referensi.html`, badge status (`NORMAL`, `HANGAT`, `PANAS`), serta informasi batas suhu (*threshold*) aktif.
* **Grid 2 Kolom Ringkasan:**
  * **Kartu Kelembapan:** Circular gauge cyan menampilkan persentase kelembapan (`%`) dari DHT11.
  * **Kartu Status Kipas & Aksi Cepat:** Menampilkan status kipas (`ON`/`OFF`), mode aktif (`AUTO`/`MANUAL`), serta tombol saklar cepat kipas.
* **Kartu Ringkas Sensor PIR AM312:** Menampilkan status cepat apakah ruangan terdeteksi ada orang atau kosong (dengan tautan ke tab **Grafik** untuk detail log gerak).

### 5.2 Grafik Suhu & Sensor PIR AM312 (Tab 2)
Halaman analisis tren suhu ruangan dan pemantauan deteksi keberadaan orang.
* **Grafik Tren Suhu (*Line Chart*):**
  * Menampilkan kurva perubahan suhu dengan **garis batas (*threshold line*)** agar terlihat jelas kapan suhu melewati ambang batas.
  * **Filter Rentang Waktu:** `Realtime (15 Menit)`, `1 Jam`, `24 Jam`, dan `7 Hari` (data historis ditarik dari Supabase `temperature_logs`).
  * **Tooltip Interaktif:** Saat titik grafik disentuh, muncul detail suhu, kelembapan, status kipas, dan jam pencatatan.
* **Ringkasan Statistik Suhu:** Menampilkan **Suhu Minimum**, **Suhu Maksimum**, dan **Rata-rata Suhu** pada rentang waktu yang dipilih.
* **Modul Sensor PIR AM312 (Deteksi Keberadaan Orang):**
  * **Status Visual:** **Ada Orang Terdeteksi** (`pir: true`, ikon menyala + animasi *pulse* halus) vs **Ruangan Kosong** (`pir: false`, tampilan netral/redup).
  * **Informasi Waktu:** Menampilkan stempel waktu *"Terakhir terdeteksi: HH:mm:ss"* (atau selisih menit).
  * **Log Aktivitas Gerakan Terbaru:** Daftar 5–10 kejadian terakhir saat ruangan terdeteksi ada orang.

### 5.3 Kontrol Kipas & Otomatisasi (Tab 3)
Halaman khusus untuk mengatur otomatisasi suhu ruangan dan aktuator pada NodeMCU secara dua arah via MQTT.
* **Pemilih Mode Operasi (`AUTO` / `MANUAL`):**
  * **Mode `AUTO`:** Kipas menyala/mati otomatis mengikuti batas suhu (*threshold*) dan logika hysteresis di NodeMCU.
  * **Mode `MANUAL`:** Pengguna mengendalikan kipas secara langsung (status kipas terakhir dipertahankan saat berpindah dari `AUTO` ke `MANUAL`).
* **Saklar Kipas (`ON` / `OFF`):** Aktif saat Mode `MANUAL`, dilengkapi *loading state* hingga menerima konfirmasi status balik dari NodeMCU via MQTT (`<prefix>/sensor`).
* **Pengaturan Batas Suhu (*Threshold*):** Slider / stepper dalam rentang `15.0°C – 50.0°C` (default `30.0°C`) dengan tombol **Simpan**, mengirim perintah ke `<prefix>/control/threshold` (tersimpan di EEPROM NodeMCU).
* **Kontrol Buzzer Alarm (`MUTE` / `UNMUTE`):** Tombol untuk membisukan atau mengaktifkan kembali bunyi alarm suhu panas pada perangkat (`<prefix>/control/buzzer`).
* **Status Modul Hardware (`hw`):** Informasi ringkas sensor & aktuator yang aktif di NodeMCU (`DS18B20`, `DHT11`, `PIR`, `Relay`, `Buzzer`, `OLED`, `LCD`).

### 5.4 Riwayat & Ekspor Data (Tab 4)
Halaman pencatatan log suhu jangka panjang dari Supabase untuk analisis dan pelaporan tugas.
* **Daftar / Tabel Riwayat:** Menampilkan `Waktu (Tanggal & Jam)`, `Suhu (°C)`, `Kelembapan (%)`, `Status Kipas (ON/OFF)`, dan `Status Suhu (NORMAL / HANGAT / PANAS)`.
* **Filter & Pencarian:** Filter rentang tanggal (`Hari Ini`, `7 Hari Terakhir`, `Custom`) serta filter kondisi (`Semua`, `PANAS`, `HANGAT`, `NORMAL`).
* **Paginasi / Muat Lebih Banyak:** Menjaga performa tetap ringan di HP saat data Supabase mencapai ribuan baris.
* **Ekspor Data ke CSV:**
  * Mengonversi data sesuai filter aktif ke format `.csv` standar (`created_at,temperature,humidity,relay_status,alert_status`).
  * **Di Expo Web:** Langsung memicu unduhan file `riwayat-suhu-YYYYMMDD.csv`.
  * **Di Mobile (Expo Go):** Menyimpan file sementara via `expo-file-system` lalu membuka dialog *Share* via `expo-sharing`.

### 5.5 Pusat Notifikasi (Header Lonceng)
Halaman peringatan sistem yang diakses dari tombol Lonceng di header kanan atas.
* **Jenis Peringatan In-App:**
  * Peringatan suhu panas (`PANAS` / melewati *threshold*).
  * Peringatan status perangkat (NodeMCU `offline` / `online` kembali).
  * Aktivitas otomatisasi (kipas otomatis menyala/mati).
* **Daftar Notifikasi:** Menampilkan ikon level keparahan (`Info`, `Warning`, `Critical`), pesan, dan waktu kejadian, disertai tombol **Tandai Semua Sudah Dibaca**.
* **Integrasi Bot Telegram:** Status aktif peringatan Telegram & tombol **Tes Kirim Bot Telegram** untuk verifikasi saat demo/presentasi.

---

## 6. Pembagian Fitur untuk 2 Developer FE Mobile

Pembagian dilakukan **berdasarkan menu navbar dan kepemilikan file di dalam `mobile/`** agar beban kerja 50/50 seimbang dan minim *merge conflict*:

| Developer | Fondasi & Service (`mobile/`) | Menu Navbar & Fitur yang Dimiliki |
| :--- | :--- | :--- |
| **FE Dev 1**<br>*(Realtime, Dashboard & Kontrol)* | • Setup proyek Expo di `mobile/` & `.env.example`<br>• `src/types/iot.ts` (kontrak tipe data)<br>• `src/store/useIotStore.ts` (Zustand realtime)<br>• `src/services/mqttClient.ts` (EMQX WSS + auto-reconnect) | **1. Tab `Dashboard`** (`(tabs)/index.tsx`)<br>• Header status perangkat (`Online`/`Offline`) & banner offline<br>• Gauge suhu melengkung + badge status & threshold<br>• Kartu kelembapan & kartu aksi cepat kipas<br>• Kartu ringkas PIR AM312<br><br>**2. Tab `Kontrol`** (`(tabs)/control.tsx`)<br>• Pemilih mode `AUTO` / `MANUAL`<br>• Saklar kipas `ON`/`OFF` + *loading* konfirmasi MQTT<br>• Slider/stepper *Threshold* (`15–50°C`) + Simpan<br>• Toggle `MUTE`/`UNMUTE` Buzzer & ringkasan status `hw` |
| **FE Dev 2**<br>*(UI System, Grafik, Riwayat & Notifikasi)* | • `src/constants/theme.ts` (design token `referensi.html`)<br>• Layout Header + Bottom Navbar `(tabs)/_layout.tsx`<br>• `src/services/supabase.ts` (query `temperature_logs`)<br>• `src/services/csvExport.ts` (ekspor CSV Web & Mobile) | **1. Tab `Grafik`** (`(tabs)/monitor.tsx`)<br>• Line chart tren suhu + garis *threshold* & tooltip<br>• Filter rentang waktu (`15m`, `1j`, `24j`, `7h`) & statistik Min/Max/Avg<br>• Modul Sensor PIR AM312 (status pulse, *last detected*, log gerak)<br><br>**2. Tab `Riwayat`** (`(tabs)/history.tsx`)<br>• Tabel/list log `temperature_logs` + paginasi<br>• Filter tanggal & filter status (`NORMAL`/`HANGAT`/`PANAS`)<br>• Tombol Ekspor CSV lintas platform<br><br>**3. Header `Notifikasi`** (`notifications.tsx`)<br>• Daftar notif in-app + *Tandai Semua Dibaca* + badge merah<br>• Status & tombol **Tes Bot Telegram** |

---

## 7. Kontrak Data (MQTT & Database Supabase)

> Diselaraskan dengan implementasi aktual tim Backend di `README.md` dan `backend/supabase/schema.sql`.

### A. Topik MQTT (`broker.emqx.io` • WebSocket TLS: `wss://broker.emqx.io:8084/mqtt`)
Prefix default: `smkn1boyolangu/kel1` (dapat dikonfigurasi via `EXPO_PUBLIC_MQTT_TOPIC_PREFIX`).

| Topik MQTT | Arah | Contoh Payload |
| :--- | :--- | :--- |
| `<prefix>/status` | NodeMCU $\rightarrow$ App *(LWT, retained)* | `online` atau `offline` |
| `<prefix>/sensor` | NodeMCU $\rightarrow$ App *(retained, tiap 2.5 dtk)* | `{"suhu":33.5,"kelembapan":78.0,"kipas":"ON","mode":"AUTO","threshold":30.0,"status":"PANAS","buzzer_muted":false,"sensor_ok":true,"has_humidity":true,"pir":true,"hw":{"ds18b20":true,"dht11":true,"oled":true,"lcd1602":true,"relay":true,"buzzer":false,"leds":false,"pir":true}}` |
| `<prefix>/control/mode` | App $\rightarrow$ NodeMCU | `AUTO` atau `MANUAL` |
| `<prefix>/control/relay` | App $\rightarrow$ NodeMCU | `ON` atau `OFF` |
| `<prefix>/control/threshold` | App $\rightarrow$ NodeMCU | `32.0` (rentang `15.0`–`50.0`) |
| `<prefix>/control/buzzer` | App $\rightarrow$ NodeMCU | `MUTE` atau `UNMUTE` |

### B. Skema Tabel Supabase (`public.temperature_logs`)
* **Kolom:** `id` (`bigint`, PK), `created_at` (`timestamptz`), `temperature` (`real`), `humidity` (`real`), `relay_status` (`boolean`), `alert_status` (`text`: `'NORMAL' | 'HANGAT' | 'PANAS'`).
* **Akses Frontend:** Gunakan `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` (kebijakan RLS mengizinkan `SELECT`).

### C. Tipe Data Inti TypeScript (`mobile/src/types/iot.ts`)
```ts
export type ControlMode = 'AUTO' | 'MANUAL';
export type AlertStatus = 'NORMAL' | 'HANGAT' | 'PANAS';
export type FanState = 'ON' | 'OFF';

export interface HardwareFlags {
  ds18b20: boolean;
  dht11: boolean;
  oled: boolean;
  lcd1602: boolean;
  relay: boolean;
  buzzer: boolean;
  leds: boolean;
  pir: boolean;
}

export interface SensorPayload {
  suhu: number;
  kelembapan: number;
  kipas: FanState;
  mode: ControlMode;
  threshold: number;
  status: AlertStatus;
  buzzer_muted: boolean;
  sensor_ok: boolean;
  has_humidity: boolean;
  pir: boolean;
  hw?: HardwareFlags;
}

export interface TemperatureLog {
  id: number;
  created_at: string;
  temperature: number;
  humidity: number;
  relay_status: boolean;
  alert_status: AlertStatus;
}
```

---

## 8. Struktur Folder Proyek

```text
mobile/
├── src/
│   ├── app/                      # Expo Router (Halaman & Navigasi)
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx       # Bottom Tab Navigation (4 Menu: Dashboard, Grafik, Kontrol, Riwayat)
│   │   │   ├── index.tsx         # Tab 1: Dashboard Utama
│   │   │   ├── monitor.tsx       # Tab 2: Grafik Suhu & Sensor PIR AM312
│   │   │   ├── control.tsx       # Tab 3: Kontrol Kipas, Threshold & Buzzer
│   │   │   └── history.tsx       # Tab 4: Riwayat & Ekspor CSV
│   │   ├── notifications.tsx     # Layar Sekunder: Pusat Notifikasi (via Header Lonceng)
│   │   └── _layout.tsx           # Root Layout (Tema & Inisialisasi MQTT)
│   ├── components/               # Komponen UI (TempGauge, HumidityRing, PirCard, TempChart, dll.)
│   ├── constants/
│   │   └── theme.ts              # Design Token dari referensi.html
│   ├── services/
│   │   ├── mqttClient.ts         # Koneksi EMQX WebSocket (auto-reconnect)
│   │   ├── supabase.ts           # Inisialisasi Supabase Client & query temperature_logs
│   │   └── csvExport.ts          # Logika ekspor CSV lintas platform (Web & Mobile)
│   ├── store/
│   │   └── useIotStore.ts        # State management realtime (Zustand)
│   └── types/
│       └── iot.ts                # Interface TypeScript
├── .env.example                  # Template variabel lingkungan (tanpa rahasia asli)
├── app.json                      # Konfigurasi Expo (Web & Mobile)
└── tsconfig.json                 # Konfigurasi TypeScript
```

---

## 9. Kebutuhan Teknis, Non-Fungsional & Deployment

### Kebutuhan Lingkungan (`.env`)
* `EXPO_PUBLIC_MQTT_BROKER_URL` (contoh: `wss://broker.emqx.io:8084/mqtt`)
* `EXPO_PUBLIC_MQTT_USERNAME` & `EXPO_PUBLIC_MQTT_PASSWORD` *(jika pakai EMQX Cloud)*
* `EXPO_PUBLIC_SUPABASE_URL` & `EXPO_PUBLIC_SUPABASE_ANON_KEY`

### Kebutuhan Non-Fungsional
* **Responsif Mobile-First:** Tata letak maksimal lebar kontainer (`max-w-md` atau grid responsif) agar tetap rapi saat dibuka di browser HP maupun layar laptop saat presentasi.
* **Ketahanan Koneksi (*Resilience*):** MQTT wajib mendukung *auto-reconnect* otomatis jika jaringan HP berpindah atau terputus sesaat, serta menampilkan banner peringatan jika NodeMCU *offline* lebih dari 15 detik.
* **Keamanan Dasar:** File `.env` wajib masuk `.gitignore` sebelum *commit* ke GitHub; aktifkan *Row Level Security (RLS)* di Supabase untuk membatasi akses tabel.
* **Kesiapan Demo & GitHub:**
  * Build web via `npx expo export --platform web` dan *deploy* ke Vercel/Netlify untuk mendapatkan link HTTPS publik.
  * Sertakan panduan instalasi (`npm install`, `.env.example`, `npx expo start`) di `README.md` repository GitHub.