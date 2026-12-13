# Roadmap Peningkatan Profesional & Polish UI/UX
## Smart Temp Monitor — Aplikasi Mobile & Web (Expo + TypeScript)

Dokumen ini berisi daftar peningkatan prioritas untuk membuat aplikasi **Smart Temp Monitor** terlihat lebih profesional, interaktif, dan siap presentasi (target: 28–30 Desember 2026) tanpa keluar dari fokus utama sistem monitoring & otomatisasi suhu ruangan berbasis IoT.

---

## 1. Prioritas Tinggi — Dampak Visual & UX Langsung Terasa

### 1.1 Animasi Mikro (*Micro-Interactions*) & Haptic Feedback
- [V] **Animasi Putaran Kipas:** Ikon `Fan` berputar halus saat status kipas `ON` di Dashboard (`FanQuickCard.tsx`) dan tab Kontrol (`control.tsx`).
- [V] **Transisi Halus Gauge & Progress Bar:** Animasi pergerakan thumb pada `TempArcGauge`, progres lingkaran `HumidityRingCard`, dan bar kekuatan sinyal `WifiStatusCard`.
- [V] **Haptic Feedback (`expo-haptics`):** Getaran sentuhan ringan saat menekan saklar kipas, berpindah mode `AUTO`/`MANUAL`, atau menyimpan nilai *threshold* di HP.

### 1.2 Pull-to-Refresh & Skeleton Loading
- [V] **Pull-to-Refresh (`RefreshControl`):** Pengguna dapat menarik layar ke bawah untuk memuat ulang data Supabase di tab **Grafik** (`monitor.tsx`) dan tab **Riwayat** (`history.tsx`).
- [V] **Skeleton Loading:** Mengganti tampilan loading standar dengan *skeleton card* bertema gelap (`#1C1E23` / `#262930`) agar transisi data terlihat modern.

### 1.3 Custom App Icon & Splash Screen (Dark Theme)
- [V] Ganti ikon aplikasi (`icon.png`, `android-icon-*.png`, `favicon.png`) dan `splash-icon.png` di `mobile/assets/` dengan desain logo khusus **Smart Temp Monitor** bertema gelap (`#121316` dengan aksen cyan `#1EE3CF` & amber `#FFD015`).

### 1.4 Header Lebih Bersih untuk Mode Presentasi
- [V] Tambahkan opsi *collapse* / sembunyikan bar simulasi Mode Demo agar tampilan layar utama tetap sebersih aplikasi produksi saat didemokan atau diambil tangkapan layar.

---

## 2. Prioritas Menengah — Nilai Tambah Fitur IoT

### 2.1 Kartu Integrasi & Tombol "Tes Bot Telegram"
- [ ] Lengkapi halaman **Notifikasi** (`mobile/src/app/notifications.tsx`) sesuai PRD Bagian 5.5 dengan kartu status integrasi **Bot Telegram** dan tombol **Tes Kirim Bot Telegram** (terhubung ke Edge Function `telegram-alert` milik Backend).

### 2.2 Mini Sparkline Tren Suhu di Dashboard
- [ ] Tambahkan pratinjau grafik mini (*sparkline*) 15 menit terakhir + indikator arah tren (`+0.4°C naik` / `stabil` / `turun`) di **Dashboard** (`index.tsx`) agar tren suhu terbaca cepat tanpa pindah tab.

### 2.3 Pengaturan Preferensi Pengguna (Lokal)
- [ ] Simpan preferensi lokal (misal via `@react-native-async-storage/async-storage`):
  - Ubah nama ruangan yang ditampilkan di header (contoh: *Lab Komputer SMKN 1*, *Ruang Server*).
  - Toggle kategori push notifikasi (Suhu `+5°C`, Kipas `ON/OFF`, Sensor PIR, Perangkat Offline/Online) agar pengguna dapat memilih notifikasi yang diinginkan.

---

## 3. Kesiapan Produksi & Integrasi Akhir (Fase 5)

### 3.1 Deploy Expo Web ke HTTPS Publik
- [ ] Build produksi (`npx expo export --platform web`) dan deploy ke **Vercel** atau **Netlify** agar aplikasi dapat dibuka melalui link HTTPS dari browser HP penguji sekaligus mendukung notifikasi web HTTPS.

### 3.2 Sinkronisasi Field Wi-Fi dengan Tim Backend *(Opsional)*
- [ ] Koordinasikan dengan tim Backend untuk menambahkan field opsional berikut pada payload JSON topik `<prefix>/sensor` di firmware ESP8266:
  - `"rssi": WiFi.RSSI()`
  - `"ssid": WiFi.SSID()`
  - `"ip": WiFi.localIP().toString()`
- [ ] Dengan tambahan tersebut, `WifiStatusCard` dan `WifiSummaryCard` akan otomatis menampilkan sinyal & info jaringan asli dari ESP8266 tanpa perlu perubahan di kode Mobile.
