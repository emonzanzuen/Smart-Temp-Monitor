# Smart Temp Monitor (Monorepo: Firmware ESP8266, Backend Supabase & Mobile/Frontend)

Sistem pemantauan & otomatisasi suhu ruangan berbasis IoT. Repositori ini menggunakan struktur **monorepo** yang memisahkan **Backend** (`backend/firmware/` untuk Firmware NodeMCU ESP8266 dan `backend/supabase/` untuk Supabase PostgreSQL & Bot Telegram), **Aplikasi Mobile/Frontend** (`mobile/`), serta **Dokumentasi** (`docs/`).

---

## 1. Perangkat Keras Terdeteksi & Pemetaan Pin

Hasil pemindaian otomatis (`Hardware Auto-Scanner`) pada `COM3` (`ESP8266EX`, 4MB Flash, MAC `ec:fa:bc:d5:1a:6a`, **Bluino NodeMCU Starter Shield**):

| Komponen | Pin NodeMCU | Alamat / Tipe | Status |
| :--- | :--- | :--- | :--- |
| **OLED 128x64 I2C** | `D1` (SCL), `D2` (SDA) | `0x3C` (SSD1306) | Terdeteksi & Aktif (`HAS_OLED`) |
| **LCD 16x2 I2C** | `D1` (SCL), `D2` (SDA), `VV` (5V) | `0x27` / `0x3F` (PCF8574) | Aktif (`HAS_LCD_I2C = 1`, dipasang ke `VV`/5V) |
| **Sensor DS18B20** | `D3` (GPIO0) | OneWire | Terdeteksi & Aktif (suhu utama, `HAS_DS18B20`) |
| **Sensor DHT11** | `D4` (GPIO2) | Digital | Aktif (kelembapan + fallback suhu, `HAS_DHT11`) |
| **Relay 5V** | `D5` (GPIO14) | Output Active-LOW Open-Drain (`RELAY_ACTIVE_LOW = 1`, `RELAY_OPEN_DRAIN = 1`, `IN=D5`, `VCC=VV`, `GND=GND`) | Aktif (`HAS_RELAY = 1`) |
| **Buzzer Pasif** | `D6` (GPIO12) | Output PWM / Melodi (`BUZZER_PASSIVE=1`) | Aktif (`HAS_BUZZER = 1`, alarm otomatis saat `PANAS`) |
| **LED Indikator** | — | — | Opsional (`HAS_LEDS = 0`, tidak dipakai) |
| **PIR AM312** | `D7` (GPIO13) | Input Deteksi Gerakan | Opsional (`HAS_PIR = 0`, nonaktif; set `1` jika modul PIR sehat) |

> **Catatan:** Seluruh komponen dapat diaktifkan/dinonaktifkan secara modular melalui *feature flags* di `backend/firmware/include/config.h` jika ada komponen fisik yang tidak tersedia.

---

## 2. Struktur Proyek

```text
Smart-Temp-Monitor/
├── Smart_Temp_Monitor.code-workspace  # VS Code Multi-Root Workspace (Firmware + Monorepo)
├── backend/
│   ├── firmware/                      # Firmware NodeMCU ESP8266 (PlatformIO)
│   │   ├── platformio.ini             # Konfigurasi PlatformIO (env: nodemcuv2 & scanner)
│   │   ├── include/
│   │   │   ├── config.h               # Feature flags hardware & pemetaan pin
│   │   │   ├── types.h                # Struct state sistem
│   │   │   └── secrets.example.h      # Template kredensial (salin ke backend/firmware/include/secrets.h)
│   │   └── src/
│   │       ├── main.cpp               # Entry point firmware utama & Serial CLI
│   │       ├── sensors.cpp / .h       # Pembacaan non-blocking DS18B20, DHT11, PIR
│   │       ├── actuators.cpp / .h     # Kontrol Relay, Buzzer, LED, & uji pin
│   │       ├── display.cpp / .h       # Tampilan dual display OLED 128x64 & LCD 16x2 I2C
│   │       ├── automation.cpp / .h    # Logika AUTO/MANUAL, hysteresis, EEPROM
│   │       ├── local_portal.cpp / .h  # SoftAP Captive Portal & dashboard offline (192.168.4.1)
│   │       ├── network.cpp / .h       # Wi-Fi (AP+STA fallback), MQTT (LWT + 2-way), Supabase REST API
│   │       └── scanner_main.cpp       # Firmware diagnostik auto-scanner (env: scanner)
│   └── supabase/                      # Backend Supabase & Bot Telegram
│       ├── schema.sql                 # Skema tabel temperature_logs, cooldown, & RLS
│       ├── README.md                  # Panduan lengkap deploy Supabase & Bot Telegram
│       └── functions/
│           ├── telegram-alert/        # Edge Function notifikasi darurat anti-spam
│           └── telegram-bot/          # Edge Function /status, /actions, & MQTT-over-WSS
├── mobile/                            # Aplikasi Mobile & Web (Expo TypeScript)
└── docs/                              # Dokumentasi proyek (PRD, spesifikasi, dll.)
    └── PRD Proyek IoT Monitoring & Otomatisasi Suhu.md
```

---

## 3. Cara Instalasi & Penggunaan

### A. Firmware ESP8266 (PlatformIO)
1. Buka file `Smart_Temp_Monitor.code-workspace` di VS Code (**File → Open Workspace from File...**) agar ekstensi PlatformIO langsung mendeteksi `backend/firmware/platformio.ini` (menampilkan tombol Build/Upload/Monitor) sambil tetap dapat mengakses seluruh folder monorepo. *(Alternatif: masuk ke folder `backend/firmware/` lewat terminal).*
2. Salin `backend/firmware/include/secrets.example.h` menjadi `backend/firmware/include/secrets.h`, lalu isi:
   - `WIFI_SSID` & `WIFI_PASSWORD` (wajib 2.4 GHz)
   - `MQTT_HOST` (default `broker.emqx.io`) & `MQTT_TOPIC_PREFIX`
   - `SUPABASE_URL` & `SUPABASE_ANON_KEY` (mendukung format baru `sb_publishable_...` maupun JWT `anon` key)
3. *(Jika baru clone dari GitHub)* Folder `backend/firmware/.pio/` tidak ikut disimpan di Git. Instal 10 library yang tercantum di header `backend/firmware/platformio.ini` ke `backend/firmware/.pio/custom_libs` menggunakan `pio pkg install -e nodemcuv2 --no-save --skip-dependencies -l "<nama_library>"` (lalu pindahkan isi `.pio/libdeps/nodemcuv2` ke `.pio/custom_libs`), atau aktifkan `lib_deps` standar PlatformIO bila environment global tidak bermasalah.
4. Sesuaikan flag komponen di `backend/firmware/include/config.h` bila ada komponen yang tidak terpasang.
5. Build & upload ke NodeMCU (port terdeteksi otomatis, atau atur `upload_port` jika perlu):
   ```powershell
   cd backend/firmware
   pio run -e nodemcuv2 -t upload
   pio device monitor -b 115200
   ```
6. Perintah diagnostik lewat Serial Monitor (`115200` baud):
   - `STATUS` — Lihat seluruh pembacaan sensor, mode, & status cloud
   - `MODE AUTO` / `MODE MANUAL` — Ganti mode otomatisasi
   - `FAN ON` / `FAN OFF` — Nyalakan/matikan relay secara manual
   - `THRESH 32.0` — Ubah batas suhu panas (tersimpan di EEPROM)
   - `MUTE` / `UNMUTE` — Matikan/aktifkan bunyi buzzer
   - `WIFI AP` / `WIFI RESET` — Aktifkan saluran lokal (`SmartTemp-Local`) / reset Wi-Fi EEPROM ke `secrets.h`
   - `TEST D0` — Uji pin output (`D0`, `D5`, `D6`, `D8`) untuk memastikan posisi jumper
7. **Saluran Lokal Fallback (Saat Wi-Fi Utama Tidak Tersambung > 20 detik):**
   - NodeMCU otomatis membuka hotspot **`SmartTemp-Local`** (password: `smarttemp123`) dengan halaman offline di **`http://192.168.4.1`** untuk memantau suhu, menyalakan/mematikan kipas, serta scan & ganti Wi-Fi (tersimpan ke EEPROM). SoftAP otomatis mati 10 detik setelah Wi-Fi utama kembali terhubung.

7. Untuk memindai ulang perangkat keras I2C/OneWire/DHT/PIR kapan saja (`RESCAN` atau `PIR D7`):
   ```powershell
   cd backend/firmware
   pio run -e scanner -t upload
   ```

### B. Backend Supabase & Bot Telegram
Ikuti panduan lengkap di [`backend/supabase/README.md`](backend/supabase/README.md) untuk:
1. Menjalankan `backend/supabase/schema.sql` di Supabase SQL Editor.
2. Membuat bot di `@BotFather` dan men-deploy Edge Function `telegram-alert` (dan opsional `telegram-bot`).
3. Mengaktifkan Database Webhook pada tabel `public.temperature_logs` (`INSERT`).

### C. Aplikasi Mobile & Web (`mobile/` - Expo TypeScript)
1. Masuk ke folder `mobile/` dan salin template environment:
   ```powershell
   cd mobile
   Copy-Item .env.example .env
   ```
2. Isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` di `mobile/.env` agar sesuai dengan proyek Supabase pada `backend/firmware/include/secrets.h` (`EXPO_PUBLIC_MQTT_BROKER_URL` dan `EXPO_PUBLIC_MQTT_TOPIC_PREFIX` sudah mengarah ke `broker.emqx.io` / `smkn1boyolangu/kel1`).
3. Instal dependensi dan jalankan aplikasi:
   ```powershell
   npm install
   npx expo start        # Expo Go (Android/iOS)
   npx expo start --web  # Pratinjau Web (tampilan mobile)
   ```

---

## 4. Kontrak API & MQTT (Untuk Integrasi Rekan Tim Frontend)

### Topik MQTT (`broker.emqx.io` • WebSocket TLS: `wss://broker.emqx.io:8084/mqtt`)
Prefix default: `smkn1boyolangu/kel1`

| Topik | Arah | Contoh Payload | Keterangan |
| :--- | :--- | :--- | :--- |
| `<prefix>/status` | ESP → Web | `online` atau `offline` | Retained + LWT (status alat hidup/mati) |
| `<prefix>/sensor` | ESP → Web | `{"suhu":33.5,"kelembapan":78.0,"kipas":"ON","mode":"AUTO","threshold":30.0,"status":"PANAS","buzzer_muted":false,"sensor_ok":true,"has_humidity":true,"pir":true,"hw":{"ds18b20":true,"dht11":true,"oled":true,"lcd1602":true,"relay":true,"buzzer":false,"leds":false,"pir":true}}` | Data sensor & status aktuator realtime (tiap 2.5 detik, retained) |
| `<prefix>/control/mode` | Web → ESP | `AUTO` atau `MANUAL` | Ubah mode otomatisasi (status kipas dipertahankan saat pindah ke `MANUAL`) |
| `<prefix>/control/relay` | Web → ESP | `ON` atau `OFF` | Kontrol kipas saat mode `MANUAL` |
| `<prefix>/control/threshold` | Web → ESP | `32.0` | Ubah batas suhu panas (`15.0`–`50.0`) |
| `<prefix>/control/buzzer` | Web → ESP | `MUTE` atau `UNMUTE` | Mute/unmute alarm buzzer |

### Tabel Supabase (`public.temperature_logs`)
- **Akses Frontend:** Gunakan `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (kebijakan RLS mengizinkan `SELECT`).
- **Kolom:** `id`, `created_at` (TIMESTAMPTZ), `temperature` (REAL), `humidity` (REAL), `relay_status` (BOOLEAN), `alert_status` (`'NORMAL' | 'HANGAT' | 'PANAS'`).
