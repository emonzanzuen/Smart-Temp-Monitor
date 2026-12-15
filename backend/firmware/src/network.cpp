#include "network.h"
#include "config.h"
#include "secrets.h"
#include "automation.h"
#include "local_portal.h"

#include <EEPROM.h>
#include <stddef.h>
#include <ESP8266WiFi.h>
#include <WiFiClientSecureBearSSL.h>
#include <ESP8266HTTPClient.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

namespace {
  struct PersistedWifi {
    uint32_t magic;
    char     ssid[33];
    char     password[65];
    uint8_t  checksum;
  };

  constexpr uint32_t WIFI_EEPROM_MAGIC = 0x53545731; // "STW1"

  WiFiClient g_wifiClient;
  PubSubClient g_mqtt(g_wifiClient);
  SystemState* g_statePtr = nullptr;

  String g_topicSensor;
  String g_topicStatus;
  String g_topicCtrlRelay;
  String g_topicCtrlMode;
  String g_topicCtrlThreshold;
  String g_topicCtrlBuzzer;

  char          g_wifiSsid[33]            = "";
  char          g_wifiPass[65]            = "";
  bool          g_usingCustomWifi         = false;
  unsigned long g_lastWifiAttemptMs       = 0;
  unsigned long g_wifiDisconnectedSinceMs = 0;
  unsigned long g_staConnectedAtMs        = 0;
  bool          g_staConnectRequested     = false;
  bool          g_staForceReconnect       = false;
  unsigned long g_lastMqttAttemptMs       = 0;
  unsigned long g_lastMqttPubMs           = 0;
  unsigned long g_lastSupaPostMs          = 0;
  float         g_lastSupaTemp            = NAN;
  AlertLevel    g_lastSupaAlert           = AlertLevel::NORMAL;

  bool isPlaceholder(const char* val) {
    if (!val || val[0] == '\0') return true;
    return (strstr(val, "YOUR_") != nullptr);
  }

  uint8_t calcWifiChecksum(const PersistedWifi& w) {
    const uint8_t* p = reinterpret_cast<const uint8_t*>(&w);
    uint8_t sum = 0;
    for (size_t i = 0; i < offsetof(PersistedWifi, checksum); i++) {
      sum ^= p[i];
    }
    return sum;
  }

  void copyStr(char* dst, size_t dstSize, const char* src) {
    if (dstSize == 0) return;
    if (!src) {
      dst[0] = '\0';
      return;
    }
    strncpy(dst, src, dstSize - 1);
    dst[dstSize - 1] = '\0';
  }

  void loadWifiCredentials(SystemState& state) {
    PersistedWifi w{};
    EEPROM.get(WIFI_EEPROM_OFFSET, w);
    if (w.magic == WIFI_EEPROM_MAGIC &&
        w.checksum == calcWifiChecksum(w) &&
        w.ssid[0] != '\0') {
      w.ssid[sizeof(w.ssid) - 1] = '\0';
      w.password[sizeof(w.password) - 1] = '\0';
      copyStr(g_wifiSsid, sizeof(g_wifiSsid), w.ssid);
      copyStr(g_wifiPass, sizeof(g_wifiPass), w.password);
      g_usingCustomWifi = true;
      state.wifiConfigured = true;
      copyStr(state.activeSsid, sizeof(state.activeSsid), g_wifiSsid);
      Serial.printf("[WIFI] Loaded custom SSID from EEPROM: '%s'\n", g_wifiSsid);
      return;
    }

    g_usingCustomWifi = false;
    if (!isPlaceholder(WIFI_SSID)) {
      copyStr(g_wifiSsid, sizeof(g_wifiSsid), WIFI_SSID);
      copyStr(g_wifiPass, sizeof(g_wifiPass), WIFI_PASSWORD);
      state.wifiConfigured = true;
      copyStr(state.activeSsid, sizeof(state.activeSsid), g_wifiSsid);
    } else {
      g_wifiSsid[0] = '\0';
      g_wifiPass[0] = '\0';
      state.wifiConfigured = false;
      state.activeSsid[0] = '\0';
    }
  }

  void startLocalAp(SystemState& state) {
    if (state.localApActive) return;
    WiFi.mode(WIFI_AP_STA);
    WiFi.setPhyMode(WIFI_PHY_MODE_11G);
    WiFi.setOutputPower(WIFI_TX_POWER_DBM);

    IPAddress apIp(192, 168, 4, 1);
    IPAddress mask(255, 255, 255, 0);
    WiFi.softAPConfig(apIp, apIp, mask);
    WiFi.softAP(LOCAL_AP_SSID, LOCAL_AP_PASSWORD);

    LocalPortal::begin(state);
    state.localApActive = true;
    g_staConnectedAtMs = 0;
    Serial.printf("[LOCAL_AP] Active! SSID=%s IP=192.168.4.1\n", LOCAL_AP_SSID);
  }

  void stopLocalAp(SystemState& state) {
    if (!state.localApActive) return;
    LocalPortal::end();
    WiFi.softAPdisconnect(true);
    WiFi.mode(WIFI_STA);
    state.localApActive = false;
    g_staConnectedAtMs = 0;
    Serial.println(F("[LOCAL_AP] Stopped (Wi-Fi utama terhubung)."));
  }

  void publishTelemetry(const SystemState& state) {
    if (!g_mqtt.connected()) return;

    JsonDocument doc;
    doc["suhu"] = state.hasTemperature ? roundf(state.temperatureC * 100.0f) / 100.0f : 0.0f;
    doc["kelembapan"] = state.hasHumidity ? roundf(state.humidityPct * 10.0f) / 10.0f : 0.0f;
    doc["kipas"] = state.relayOn ? "ON" : "OFF";
    doc["mode"] = state.modeAuto ? "AUTO" : "MANUAL";
    doc["threshold"] = roundf(state.thresholdC * 10.0f) / 10.0f;
    doc["status"] = alertLevelToStr(state.alertLevel);
    doc["buzzer_muted"] = state.buzzerMuted;
    doc["sensor_ok"] = state.hasTemperature;
    doc["has_humidity"] = state.hasHumidity;
    doc["pir"] = state.pirDetected;
    doc["rssi"] = WiFi.RSSI();
    doc["ssid"] = state.activeSsid;
    doc["ip"]   = state.deviceIp;

    JsonObject hw = doc["hw"].to<JsonObject>();
    hw["ds18b20"] = (HAS_DS18B20 == 1);
    hw["dht11"]   = (HAS_DHT11 == 1);
    hw["oled"]    = (HAS_OLED == 1);
    hw["lcd1602"] = (HAS_LCD_I2C == 1);
    hw["relay"]   = (HAS_RELAY == 1);
    hw["buzzer"]  = (HAS_BUZZER == 1);
    hw["leds"]    = (HAS_LEDS == 1);
    hw["pir"]     = (HAS_PIR == 1);

    char payload[512];
    size_t len = serializeJson(doc, payload, sizeof(payload));
    g_mqtt.publish(g_topicSensor.c_str(), reinterpret_cast<const uint8_t*>(payload), len, true);
  }

  void onMqttMessage(char* topic, byte* payload, unsigned int length) {
    if (!g_statePtr) return;

    String msg;
    msg.reserve(length + 1);
    for (unsigned int i = 0; i < length; i++) {
      msg += static_cast<char>(payload[i]);
    }
    msg.trim();
    String upper = msg;
    upper.toUpperCase();

    Serial.printf("[MQTT] RX %s => %s\n", topic, msg.c_str());

    if (g_topicCtrlMode.equals(topic)) {
      if (upper == "AUTO") {
        Automation::setMode(*g_statePtr, true);
      } else if (upper == "MANUAL") {
        Automation::setMode(*g_statePtr, false);
      }
    } else if (g_topicCtrlRelay.equals(topic)) {
      if (upper == "ON" || upper == "1" || upper == "TRUE") {
        Automation::setManualRelay(*g_statePtr, true);
      } else if (upper == "OFF" || upper == "0" || upper == "FALSE") {
        Automation::setManualRelay(*g_statePtr, false);
      }
    } else if (g_topicCtrlThreshold.equals(topic)) {
      float val = msg.toFloat();
      if (val >= MIN_THRESHOLD_C && val <= MAX_THRESHOLD_C) {
        Automation::setThreshold(*g_statePtr, val);
      }
    } else if (g_topicCtrlBuzzer.equals(topic)) {
      if (upper == "MUTE" || upper == "OFF") {
        g_statePtr->buzzerMuted = true;
      } else if (upper == "UNMUTE" || upper == "ON") {
        g_statePtr->buzzerMuted = false;
      }
    }

    // Kirim balik status terbaru segera agar UI dashboard responsif
    publishTelemetry(*g_statePtr);
  }

  void ensureWifi(SystemState& state) {
    unsigned long now = millis();

    if (g_staForceReconnect) {
      g_staForceReconnect = false;
      state.wifiConnected = false;
      state.mqttConnected = false;
      g_staConnectedAtMs = 0;
      copyStr(state.deviceIp, sizeof(state.deviceIp), "OFFLINE");
      WiFi.disconnect(false);
    }

    bool connected = state.wifiConfigured && (WiFi.status() == WL_CONNECTED);
    if (connected) {
      if (!state.wifiConnected) {
        state.wifiConnected = true;
        g_wifiDisconnectedSinceMs = 0;
        if (state.localApActive) {
          g_staConnectedAtMs = now;
        }
        String ip = WiFi.localIP().toString();
        copyStr(state.deviceIp, sizeof(state.deviceIp), ip.c_str());
        Serial.printf("[WIFI] Connected! IP=%s RSSI=%d dBm\n", state.deviceIp, WiFi.RSSI());
      }
      if (state.localApActive && g_staConnectedAtMs != 0 && (now - g_staConnectedAtMs >= LOCAL_AP_GRACE_MS)) {
        stopLocalAp(state);
      }
      return;
    }

    if (state.wifiConnected) {
      state.wifiConnected = false;
      state.mqttConnected = false;
      g_staConnectedAtMs = 0;
      g_wifiDisconnectedSinceMs = now;
      copyStr(state.deviceIp, sizeof(state.deviceIp), "OFFLINE");
      Serial.println(F("[WIFI] Disconnected, mencoba reconnect..."));
    }

    if (g_wifiDisconnectedSinceMs == 0) {
      g_wifiDisconnectedSinceMs = now;
    }

    if (now < WIFI_BOOT_DELAY_MS) {
      return;
    }

    if (!state.localApActive &&
        (!state.wifiConfigured || (now - g_wifiDisconnectedSinceMs >= LOCAL_AP_FALLBACK_MS))) {
      startLocalAp(state);
    }

    if (!state.wifiConfigured) {
      return;
    }

    if (state.localApActive) {
      bool noApClients = (WiFi.softAPgetStationNum() == 0);
      bool retryDue = noApClients && (g_lastWifiAttemptMs == 0 || (now - g_lastWifiAttemptMs >= LOCAL_AP_STA_RETRY_MS));
      if (g_staConnectRequested || retryDue) {
        g_staConnectRequested = false;
        g_lastWifiAttemptMs = now;
        Serial.printf("[WIFI] Connecting to '%s' (AP+STA mode)...\n", g_wifiSsid);
        WiFi.begin(g_wifiSsid, g_wifiPass);
      }
      return;
    }

    if (now - g_lastWifiAttemptMs >= 10000UL || g_lastWifiAttemptMs == 0) {
      g_lastWifiAttemptMs = now;
      Serial.printf("[WIFI] Connecting to '%s' (TX=%.1f dBm, 11g)...\n", g_wifiSsid, WIFI_TX_POWER_DBM);
      Serial.flush();
      WiFi.mode(WIFI_STA);
      WiFi.setPhyMode(WIFI_PHY_MODE_11G);
      WiFi.setOutputPower(WIFI_TX_POWER_DBM);
      WiFi.begin(g_wifiSsid, g_wifiPass);
      Serial.println(F("[WIFI] WiFi.begin() returned, waiting for AP..."));
      Serial.flush();
    }
  }

  void ensureMqtt(SystemState& state) {
    if (!state.wifiConnected) {
      state.mqttConnected = false;
      return;
    }

    if (g_mqtt.connected()) {
      state.mqttConnected = true;
      g_mqtt.loop();
      return;
    }

    state.mqttConnected = false;
    unsigned long now = millis();
    if (now - g_lastMqttAttemptMs < 5000UL && g_lastMqttAttemptMs != 0) {
      return;
    }
    g_lastMqttAttemptMs = now;

    String clientId = String("SmartTemp-") + String(ESP.getChipId(), HEX);
    Serial.printf("[MQTT] Connecting to %s:%d as %s...\n", MQTT_HOST, MQTT_PORT, clientId.c_str());

    bool ok = false;
    if (strlen(MQTT_USERNAME) > 0) {
      ok = g_mqtt.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD,
                          g_topicStatus.c_str(), 1, true, "offline");
    } else {
      ok = g_mqtt.connect(clientId.c_str(),
                          g_topicStatus.c_str(), 1, true, "offline");
    }

    if (ok) {
      state.mqttConnected = true;
      Serial.println(F("[MQTT] Connected!"));
      g_mqtt.publish(g_topicStatus.c_str(), "online", true);
      g_mqtt.subscribe(g_topicCtrlRelay.c_str());
      g_mqtt.subscribe(g_topicCtrlMode.c_str());
      g_mqtt.subscribe(g_topicCtrlThreshold.c_str());
      g_mqtt.subscribe(g_topicCtrlBuzzer.c_str());
      publishTelemetry(state);
    } else {
      Serial.printf("[MQTT] Connect gagal (rc=%d), coba lagi 5 detik...\n", g_mqtt.state());
    }
  }

  void postToSupabase(SystemState& state) {
    if (!state.supaConfigured || !state.wifiConnected || !state.hasTemperature) return;

    unsigned long now = millis();
    // Tunggu minimal 8 detik setelah boot agar DHT11 & DS18B20 stabil sebelum POST pertama
    if (now < 8000UL) return;

    bool firstPost = (g_lastSupaPostMs == 0);
    bool intervalElapsed = (now - g_lastSupaPostMs >= SUPA_LOG_INTERVAL_MS);
    bool tempJumped = !isnan(g_lastSupaTemp) && (fabsf(state.temperatureC - g_lastSupaTemp) >= SUPA_DELTA_TEMP_C);
    bool escalatedToHot = (state.alertLevel == AlertLevel::PANAS && g_lastSupaAlert != AlertLevel::PANAS);

    // Rate-limit minimal 10 detik antar POST darurat, atau setiap 20 detik normal
    if (!firstPost && !intervalElapsed && !((tempJumped || escalatedToHot) && (now - g_lastSupaPostMs >= 10000UL))) {
      return;
    }
    g_lastSupaPostMs = now;

    // Matikan sementara tone buzzer saat TLS handshake untuk menjaga kestabilan daya & CPU
#if HAS_BUZZER && BUZZER_PASSIVE
    noTone(PIN_BUZZER);
#endif
    yield();

    BearSSL::WiFiClientSecure secureClient;
    secureClient.setInsecure();
    secureClient.setBufferSizes(2048, 512);

    HTTPClient http;
    String baseUrl(SUPABASE_URL);
    while (baseUrl.endsWith("/")) baseUrl.remove(baseUrl.length() - 1);
    if (baseUrl.endsWith("/rest/v1")) {
      baseUrl.remove(baseUrl.length() - 8);
    }
    String endpoint = baseUrl + "/rest/v1/temperature_logs";
    if (!http.begin(secureClient, endpoint)) {
      Serial.println(F("[SUPABASE] HTTP begin gagal"));
      return;
    }

    http.setTimeout(5000);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("apikey", SUPABASE_ANON_KEY);
    // Hanya kirim Authorization: Bearer jika memakai legacy JWT key (eyJ...), bukan sb_publishable_
    if (strncmp(SUPABASE_ANON_KEY, "sb_publishable_", 15) != 0) {
      http.addHeader("Authorization", String("Bearer ") + SUPABASE_ANON_KEY);
    }
    http.addHeader("Prefer", "return=minimal");

    JsonDocument doc;
    doc["temperature"] = roundf(state.temperatureC * 100.0f) / 100.0f;
    doc["humidity"] = state.hasHumidity ? roundf(state.humidityPct * 10.0f) / 10.0f : 0.0f;
    doc["relay_status"] = state.relayOn;
    doc["alert_status"] = alertLevelToStr(state.alertLevel);

    String body;
    serializeJson(doc, body);

    int code = http.POST(body);
    state.lastSupaHttpCode = code;
    if (code >= 200 && code < 300) {
      g_lastSupaTemp = state.temperatureC;
      g_lastSupaAlert = state.alertLevel;
      Serial.printf("[SUPABASE] Logged OK (HTTP %d): %.2f C, %.1f%%, %s\n",
                    code, state.temperatureC, state.humidityPct, alertLevelToStr(state.alertLevel));
    } else {
      Serial.printf("[SUPABASE] POST gagal (HTTP %d): %s\n", code, http.errorToString(code).c_str());
    }
    http.end();
  }
}

namespace Network {

void begin(SystemState& state) {
  g_statePtr = &state;

  String prefix(MQTT_TOPIC_PREFIX);
  while (prefix.endsWith("/")) {
    prefix.remove(prefix.length() - 1);
  }
  g_topicSensor        = prefix + "/sensor";
  g_topicStatus        = prefix + "/status";
  g_topicCtrlRelay     = prefix + "/control/relay";
  g_topicCtrlMode      = prefix + "/control/mode";
  g_topicCtrlThreshold = prefix + "/control/threshold";
  g_topicCtrlBuzzer    = prefix + "/control/buzzer";

  loadWifiCredentials(state);
  state.supaConfigured = !isPlaceholder(SUPABASE_URL) && !isPlaceholder(SUPABASE_ANON_KEY);

  g_mqtt.setServer(MQTT_HOST, MQTT_PORT);
  g_mqtt.setBufferSize(640);
  g_mqtt.setCallback(onMqttMessage);

  if (!state.wifiConfigured) {
    Serial.println(F("[NET] Wi-Fi belum diisi -> Saluran Lokal SoftAP akan aktif."));
  } else {
    WiFi.persistent(false);
    WiFi.setAutoReconnect(true);
    WiFi.mode(WIFI_STA);
    WiFi.setPhyMode(WIFI_PHY_MODE_11G);
    WiFi.setOutputPower(WIFI_TX_POWER_DBM);
    Serial.printf("[WIFI] Scheduled connect to '%s' (%s) after %lu ms (TX=%.1f dBm, 11g)\n",
                  g_wifiSsid, g_usingCustomWifi ? "EEPROM" : "secrets.h",
                  WIFI_BOOT_DELAY_MS, WIFI_TX_POWER_DBM);
  }

  if (!state.supaConfigured) {
    Serial.println(F("[NET] Supabase belum diisi di include/secrets.h -> Cloud logging nonaktif."));
  }
}

void loop(SystemState& state) {
  ensureWifi(state);
  if (state.localApActive) {
    LocalPortal::loop();
  }
  ensureMqtt(state);

  unsigned long now = millis();
  if (state.mqttConnected && (now - g_lastMqttPubMs >= MQTT_PUB_INTERVAL_MS)) {
    g_lastMqttPubMs = now;
    publishTelemetry(state);
  }

  postToSupabase(state);
}

void publishNow(const SystemState& state) {
  publishTelemetry(state);
}

bool saveWifiCredentials(SystemState& state, const char* ssid, const char* password) {
  if (!ssid || ssid[0] == '\0') return false;
  PersistedWifi w{};
  w.magic = WIFI_EEPROM_MAGIC;
  copyStr(w.ssid, sizeof(w.ssid), ssid);
  copyStr(w.password, sizeof(w.password), password ? password : "");
  w.checksum = calcWifiChecksum(w);
  EEPROM.put(WIFI_EEPROM_OFFSET, w);
  EEPROM.commit();

  copyStr(g_wifiSsid, sizeof(g_wifiSsid), w.ssid);
  copyStr(g_wifiPass, sizeof(g_wifiPass), w.password);
  g_usingCustomWifi = true;
  state.wifiConfigured = true;
  copyStr(state.activeSsid, sizeof(state.activeSsid), g_wifiSsid);
  g_staConnectRequested = true;
  g_staForceReconnect = true;
  g_lastWifiAttemptMs = 0;
  Serial.printf("[WIFI] Saved custom SSID '%s' to EEPROM\n", g_wifiSsid);
  return true;
}

void resetWifiCredentials(SystemState& state) {
  PersistedWifi empty{};
  empty.magic = 0;
  EEPROM.put(WIFI_EEPROM_OFFSET, empty);
  EEPROM.commit();

  loadWifiCredentials(state);
  g_staConnectRequested = true;
  g_staForceReconnect = true;
  g_lastWifiAttemptMs = 0;
  Serial.println(F("[WIFI] Custom EEPROM credentials cleared; reverted to secrets.h"));
}

void forceLocalAp(SystemState& state) {
  startLocalAp(state);
}

} // namespace Network
