# Product Requirements Document (PRD)
## Aplikasi Monitoring & Otomatisasi Suhu IoT (Expo + TypeScript)

* **Versi Dokumen:** 1.0
* **Platform Target:** Web Responsif Smartphone (Expo Web — *wajib tugas*) & Mobile Android/iOS (Expo Go)
* **Integrasi Hardware:** NodeMCU ESP8266 + Board Bluino Starter Shield (DHT11/DS18B20, PIR AM312, Relay 5V + Kipas, OLED)
* **Target Selesai:** 24 Desember 2026 (Presentasi: 28–30 Desember 2026)

---

## Daftar Isi
1. [Ringkasan Produk](#1-ringkasan-produk)
2. [Tech Stack & Arsitektur Sistem](#2-tech-stack--arsitektur-sistem)
3. [Sistem Desain & Tema (Referensi `referensi.html`)](#3-sistem-desain--tema-referensi-referensihtml)
4. [Spesifikasi Fitur Aplikasi](#4-spesifikasi-fitur-aplikasi)
   - [4.1 Dashboard](#41-dashboard)
   - [4.2 Monitoring Suhu (Grafik Suhu)](#42-monitoring-suhu-grafik-suhu)
   - [4.3 Sensor PIR AM312 (Deteksi Keberadaan Orang)](#43-sensor-pir-am312-deteksi-keberadaan-orang)
   - [4.4 Kontrol Perangkat Kipas](#44-kontrol-perangkat-kipas)
   - [4.5 Notifikasi](#45-notifikasi)
   - [4.6 Riwayat & Ekspor Data](#46-riwayat--ekspor-data)
5. [Kontrak Data (MQTT & Database Supabase)](#5-kontrak-data-mqtt--database-supabase)
6. [Struktur Folder Proyek](#6-struktur-folder-proyek)
7. [Kebutuhan Teknis, Non-Fungsional & Deployment](#7-kebutuhan-teknis-non-fungsional--deployment)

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

## 3. Sistem Desain & Tema (Referensi `referensi.html`)

> **Catatan:** Karena file `referensi.html` belum dilampirkan, struktur *Design Token* berikut disiapkan di `src/constants/theme.ts` agar seluruh warna, font, dan gaya komponen dari `referensi.html` dapat langsung dipetakan tanpa mengubah struktur kode fitur.

| Token | Peruntukan | Status |
| :--- | :--- | :--- |
| `colors.background` | Warna latar utama halaman | *Menunggu `referensi.html`* |
| `colors.surface` | Warna kartu (*card*), modal, dan *bottom bar* | *Menunggu `referensi.html`* |
| `colors.primary` | Warna aksen utama (tombol aktif, grafik, tab aktif) | *Menunggu `referensi.html`* |
| `colors.textPrimary` / `textMuted` | Hierarki teks utama dan label sekunder | *Menunggu `referensi.html`* |
| `colors.statusNormal` | Indikator suhu aman / perangkat online | Hijau (disesuaikan tema) |
| `colors.statusWarning` | Indikator suhu hangat / PIR mendeteksi gerakan | Kuning/Oranye (disesuaikan tema) |
| `colors.statusDanger` | Indikator suhu panas (*overheat*) / kipas darurat | Merah (disesuaikan tema) |
| `typography` & `radius` | Jenis font, ukuran heading, dan kelengkungan sudut kartu | *Menunggu `referensi.html`* |

---

## 4. Spesifikasi Fitur Aplikasi

### 4.1 Dashboard
Halaman utama yang merangkum seluruh kondisi sistem dalam satu layar tanpa perlu berpindah menu.
* **Header Status Perangkat:** Indikator koneksi MQTT & NodeMCU (`Online` / `Offline`) beserta waktu pembaruan terakhir (*last updated*).
* **Kartu Ringkasan Utama (*KPI Cards*):**
  * **Suhu Saat Ini ($^\circ\text{C}$)** & **Kelembapan ($\%$)** dengan badge status (`Normal`, `Hangat`, `Panas`).
  * **Status Sensor PIR AM312:** Menampilkan cepat apakah ada orang di ruangan atau kosong.
  * **Status Kipas:** Indikator `ON` / `OFF` beserta mode aktif (`AUTO` / `MANUAL`).
* **Aksi Cepat (*Quick Controls*):** Tombol saklar cepat untuk menyalakan/mematikan kipas langsung dari Dashboard.
* **Pratinjau Grafik Mini & Notifikasi Terakhir:** Cuplikan tren suhu terbaru dan 1–2 peringatan terakhir dengan tautan ke halaman detail.

### 4.2 Monitoring Suhu (Grafik Suhu)
Halaman khusus untuk memantau perubahan suhu dan kelembapan secara mendetail.
* **Tampilan Realtime:** Angka suhu besar ($^\circ\text{C}$) dan kelembapan ($\%$) yang berubah otomatis tanpa *refresh* halaman.
* **Grafik Tren Suhu (*Line Chart*):**
  * Menampilkan garis batas (*threshold line*) agar pengguna langsung melihat kapan suhu melewati ambang batas.
  * **Filter Rentang Waktu:** `Realtime (15 Menit)`, `1 Jam`, `24 Jam`, dan `7 Hari` (data historis ditarik dari Supabase).
  * **Tooltip Interaktif:** Saat titik grafik disentuh, muncul detail suhu, kelembapan, dan jam pencatatan.
* **Ringkasan Statistik:** Menampilkan **Suhu Minimum**, **Suhu Maksimum**, dan **Rata-rata Suhu** pada rentang waktu yang dipilih.

### 4.3 Sensor PIR AM312 (Deteksi Keberadaan Orang)
Halaman atau modul khusus untuk memantau status keberadaan orang di dalam ruangan.
* **Visual Status Keberadaan Orang:**
  * **Terdeteksi (`HIGH` / `1`):** Ikon/ilustrasi menyala dengan animasi *pulse* halus dan label **"Ada Orang Terdeteksi"**.
  * **Kosong (`LOW` / `0`):** Tampilan netral/redup dengan label **"Ruangan Kosong"**.
* **Informasi Waktu:** Menampilkan stempel waktu *"Terakhir terdeteksi: HH:mm:ss"* (atau *"2 menit yang lalu"*).
* **Log Aktivitas Gerakan Terbaru:** Daftar 5–10 kejadian terakhir saat ruangan terdeteksi ada orang.
* **Status Integrasi Hemat Energi:** Menampilkan apakah sensor PIR sedang ditautkan dengan otomatisasi kipas (contoh: *"Kipas otomatis hanya aktif jika suhu $> 30^\circ\text{C}$ DAN ada orang"*).

### 4.4 Kontrol Perangkat Kipas
Halaman untuk mengatur kerja Relay 5V / Kipas secara manual maupun otomatis.
* **Pemilih Mode Operasi:**
  * **Mode `AUTO`:** Kipas menyala/mati otomatis mengikuti aturan batas suhu (dan opsi sensor PIR).
  * **Mode `MANUAL`:** Pengguna memegang kendali penuh melalui tombol saklar.
* **Tombol Saklar Kipas (`ON` / `OFF`):** Aktif saat Mode `MANUAL`, dilengkapi *loading state* hingga menerima konfirmasi status balik (*acknowledgement*) dari NodeMCU via MQTT.
* **Pengaturan Batas Suhu (*Threshold*):** Slider atau input angka (misal rentang $20^\circ\text{C} - 45^\circ\text{C}$, default $30^\circ\text{C}$) dengan tombol **Simpan**, yang langsung mengirim perintah ke NodeMCU via MQTT dan menyimpan nilai baru ke Supabase.
* **Opsi Logika PIR (Hemat Energi):** Toggle *"Nyalakan kipas otomatis hanya saat ada orang (PIR AM312)"*.

### 4.5 Notifikasi
Pusat informasi peringatan sistem sekaligus status integrasi Bot Telegram.
* **Jenis Peringatan:**
  * Peringatan suhu tinggi (melewati batas *threshold*).
  * Peringatan status perangkat (NodeMCU *offline* / *online* kembali).
  * Aktivitas otomatisasi (kipas otomatis menyala/mati).
* **Daftar Notifikasi In-App:** Menampilkan ikon level keparahan (`Info`, `Warning`, `Critical`), pesan, dan waktu kejadian, dengan fitur **Tandai Semua Sudah Dibaca**.
* **Pengaturan Notifikasi:** Toggle aktif/nonaktif peringatan dan tombol **Tes Kirim Bot Telegram** untuk memverifikasi koneksi saat demo/presentasi.

### 4.6 Riwayat & Ekspor Data
Halaman pencatatan log jangka panjang untuk analisis dan pelaporan tugas.
* **Tabel / Daftar Riwayat:** Menampilkan kolom `Waktu (Tanggal & Jam)`, `Suhu (°C)`, `Kelembapan (%)`, `Status PIR (Ada/Kosong)`, dan `Status Kipas (ON/OFF)`.
* **Filter & Pencarian:** Filter berdasarkan rentang tanggal (`Hari Ini`, `7 Hari Terakhir`, `Custom`), serta filter kondisi (`Semua`, `Suhu Panas Saja`, `Saat Ada Orang`).
* **Paginasi / Muat Lebih Banyak:** Agar aplikasi tetap ringan di HP meski ribuan baris data tersimpan di Supabase.
* **Ekspor Data ke CSV:**
  * Mengonversi hasil data sesuai filter aktif menjadi format `.csv` standar (`timestamp,temperature,humidity,pir_detected,fan_status`).
  * **Di Expo Web:** Langsung memicu unduhan file `riwayat-suhu-YYYYMMDD.csv`.
  * **Di Mobile (Expo Go):** Menyimpan file sementara lalu membuka dialog *Share* (WhatsApp, Google Drive, atau Excel).

---

## 5. Kontrak Data (MQTT & Database Supabase)

### A. Topik MQTT (EMQX Broker)
| Topik MQTT | Arah | Contoh Payload JSON |
| :--- | :--- | :--- |
| `smkn1/iot/sensor/data` | NodeMCU $\rightarrow$ App | `{"temp": 31.4, "hum": 64, "pir": 1, "fan": 1, "mode": "AUTO"}` |
| `smkn1/iot/device/status` | NodeMCU $\rightarrow$ App *(LWT)* | `{"online": true}` |
| `smkn1/iot/control/fan` | App $\rightarrow$ NodeMCU | `{"mode": "MANUAL", "fan": 1}` |
| `smkn1/iot/control/config` | App $\rightarrow$ NodeMCU | `{"threshold": 30.0, "use_pir": true}` |

### B. Skema Tabel Supabase (PostgreSQL)
1. **`sensor_logs`**
   * `id` (`bigint`, PK), `temperature` (`float4`), `humidity` (`float4`), `pir_detected` (`boolean`), `fan_status` (`boolean`), `mode` (`text`), `created_at` (`timestamptz`, default `now()`).
2. **`device_settings`**
   * `id` (`int`, PK), `temp_threshold` (`float4`), `mode` (`text`), `use_pir_automation` (`boolean`), `telegram_enabled` (`boolean`), `updated_at` (`timestamptz`).
3. **`notifications`**
   * `id` (`bigint`, PK), `type` (`text`: `OVERHEAT` / `OFFLINE` / `SYSTEM`), `title` (`text`), `message` (`text`), `is_read` (`boolean`, default `false`), `sent_to_telegram` (`boolean`), `created_at` (`timestamptz`, default `now()`).

### C. Tipe Data Inti TypeScript (`src/types/iot.ts`)
```ts
export type ControlMode = 'AUTO' | 'MANUAL';

export interface SensorPayload {
  temp: number;
  hum: number;
  pir: 0 | 1;
  fan: 0 | 1;
  mode: ControlMode;
}

export interface SensorLog {
  id: number;
  temperature: number;
  humidity: number;
  pir_detected: boolean;
  fan_status: boolean;
  mode: ControlMode;
  created_at: string;
}
```

---

## 6. Struktur Folder Proyek

```text
iot-temp-monitor-app/
├── app/                          # Expo Router (Halaman & Navigasi)
│   ├── (tabs)/
│   │   ├── _layout.tsx           # Bottom Tab Navigation (Responsif Web & Mobile)
│   │   ├── index.tsx             # 1. Dashboard Utama
│   │   ├── monitor.tsx           # 2. Monitoring Suhu (Grafik) & Sensor PIR AM312
│   │   ├── control.tsx           # 3. Kontrol Kipas & Pengaturan Threshold
│   │   ├── history.tsx           # 4. Riwayat & Ekspor CSV
│   │   └── notifications.tsx     # 5. Pusat Notifikasi & Tes Telegram
│   └── _layout.tsx               # Root Layout (Provider Tema & Koneksi MQTT)
├── src/
│   ├── components/               # Komponen UI (TempCard, PirStatusCard, FanToggle, TempChart)
│   ├── constants/
│   │   └── theme.ts              # Token warna, font, dan gaya dari referensi.html
│   ├── services/
│   │   ├── mqttClient.ts         # Koneksi EMQX WebSocket (auto-reconnect)
│   │   ├── supabase.ts           # Inisialisasi Supabase Client & query helper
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

## 7. Kebutuhan Teknis, Non-Fungsional & Deployment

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