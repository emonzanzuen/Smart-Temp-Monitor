#pragma once
#include <Arduino.h>

// ============================================================================
// SMART TEMP MONITOR - KONFIGURASI HARDWARE & FEATURE FLAGS
// Hasil Auto-Scan COM3 (NodeMCU ESP8266EX 4MB + Bluino Starter Shield)
// ============================================================================
// Ubah nilai 1 (aktif) / 0 (nonaktif) sesuai komponen fisik yang Anda pasang.

// --- Sensor & Layar Terdeteksi / Terpasang ---
#define HAS_DS18B20           1   // TERDETEKSI di D3 (GPIO0) - suhu presisi (+/-0.5 C)
#define HAS_DHT11             1   // DHT11 di D4 (GPIO2) - suhu & kelembapan
#define HAS_OLED              1   // TERDETEKSI di I2C 0x3C (D1=SCL, D2=SDA)
#define HAS_LCD_I2C           1   // LCD 16x2 I2C PCF8574 (terpasang ke VV/5V, SDA=D2, SCL=D1)

// --- Komponen Opsional / Aktuator ---
// Catatan: Pin output tidak dapat dideteksi otomatis secara elektrikal.
// Sesuaikan pin di bawah dengan posisi jumper pada Bluino Shield / breadboard Anda.
// Gunakan perintah Serial `TEST D0` (dll.) untuk menguji tiap pin secara langsung.
#define HAS_RELAY             1   // Relay 5V eksternal di D5 (kipas DC 5V opsional)
#define HAS_BUZZER            1   // Buzzer pasif aktif di D6 (bunyi otomatis saat suhu PANAS >= threshold)
#define HAS_LEDS              0   // LED indikator (set 1 jika kabel LED dipasang)
#define HAS_PIR               0   // Dinonaktifkan karena modul fisik AM312 macet HIGH (mode AUTO murni suhu)

// Set 1 HANYA jika tidak ada sensor suhu fisik sama sekali (mode uji coba simulasi)
#define USE_SIMULATED_SENSOR  0

// --- Pemetaan Pin NodeMCU ESP8266 ---
// Catatan: D4 (GPIO2) terhubung ke LED_BUILTIN (active-LOW) pada board ESP-12E.
#define PIN_I2C_SCL           D1  // GPIO5 - OLED SCL
#define PIN_I2C_SDA           D2  // GPIO4 - OLED SDA
#define OLED_I2C_ADDR         0x3C
#define OLED_WIDTH            128
#define OLED_HEIGHT           64
#define LCD_I2C_COLS          16
#define LCD_I2C_ROWS          2

#define PIN_DS18B20           D3  // GPIO0  - OneWire DS18B20 (terverifikasi scan)
#define PIN_DHT               D4  // GPIO2  - DHT11 (dikembalikan ke D4)
#define DHT_TYPE              DHT11

#define PIN_RELAY             D5  // GPIO14 - Relay 5V eksternal (IN=D5, VCC=VV, GND=GND)
#define PIN_BUZZER            D6  // GPIO12 - Jumper BUZZER
#define PIN_LED_RED           D4  // GPIO2  - LED Merah (jika HAS_LEDS = 1)
#define PIN_LED_GREEN         D0  // GPIO16 - LED Hijau (NORMAL)
#define PIN_LED_YELLOW        D8  // GPIO15 - LED Kuning (HANGAT) - cabut jika bentrok boot
#define PIN_PIR               D7  // GPIO13 - Sensor PIR AM312 (terverifikasi fisik, bebas pull-up LED D0)

// --- Karakteristik Elektrikal Aktuator ---
// 0 = Active-HIGH (umum pada transistor driver Bluino Shield)
// 1 = Active-LOW  (umum pada modul relay optocoupler biru eksternal)
#define RELAY_ACTIVE_LOW      1

// 1 = Mode Open-Drain (OFF=INPUT High-Z, ON=OUTPUT LOW) untuk modul relay 5V Active-LOW
//     yang disuplai 5V (VV) agar tidak tetap menyala oleh beda tegangan 5V - 3.3V.
#define RELAY_OPEN_DRAIN      1

// 0 = Buzzer Aktif (cukup HIGH/LOW), 1 = Buzzer Pasif (menggunakan tone 2500Hz)
#define BUZZER_PASSIVE        1

// --- Parameter Otomatisasi & Interval ---
#define DEFAULT_THRESHOLD_C   35.0f   // Batas suhu PANAS default (uji mati kipas di bawah 35 C)
#define WARM_OFFSET_C         2.0f    // HANGAT = (threshold - 2.0) s/d threshold
#define HYSTERESIS_C          0.5f    // Cegah relay hidup-mati cepat di batas suhu
#define MIN_THRESHOLD_C       15.0f
#define MAX_THRESHOLD_C       50.0f

#define SENSOR_INTERVAL_MS    2000UL  // Baca sensor & update OLED setiap 2 detik
#define MQTT_PUB_INTERVAL_MS  2500UL  // Publish MQTT realtime setiap 2.5 detik
#define SUPA_LOG_INTERVAL_MS  20000UL // Simpan riwayat ke Supabase setiap 20 detik
#define SUPA_DELTA_TEMP_C     1.5f    // Atau langsung kirim jika perubahan suhu >= 1.5 C
#define OLED_REFRESH_MS       1000UL
#define WIFI_BOOT_DELAY_MS    1500UL  // Tunda WiFi.begin() agar tidak bertumpuk dengan inisialisasi awal
#define WIFI_TX_POWER_DBM     12.0f   // Kurangi lonjakan arus puncak RF agar stabil di daya USB laptop

// --- Saluran Lokal (SoftAP Fallback saat Wi-Fi utama gagal) ---
#ifndef LOCAL_AP_SSID
#define LOCAL_AP_SSID           "SmartTemp-Local"
#endif
#ifndef LOCAL_AP_PASSWORD
#define LOCAL_AP_PASSWORD       "smarttemp123"   // Minimal 8 karakter (WPA2)
#endif
#define LOCAL_AP_FALLBACK_MS    20000UL  // Aktifkan SoftAP jika gagal konek Wi-Fi > 20 detik
#define LOCAL_AP_STA_RETRY_MS   45000UL  // Coba reconnect STA tiap 45 detik saat tidak ada client AP
#define LOCAL_AP_GRACE_MS       10000UL  // Pertahankan SoftAP 10 detik setelah STA konek
#define EEPROM_TOTAL_SIZE       256      // 0..63 Automation settings, 64..191 Wi-Fi EEPROM
#define WIFI_EEPROM_OFFSET      64
