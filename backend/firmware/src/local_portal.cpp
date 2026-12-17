#include "local_portal.h"
#include "config.h"
#include "automation.h"
#include "actuators.h"
#include "network.h"

#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>
#include <DNSServer.h>
#include <ArduinoJson.h>

namespace {
  DNSServer g_dns;
  ESP8266WebServer g_server(80);
  SystemState* g_state = nullptr;
  bool g_running = false;
  bool g_routesRegistered = false;

  const char INDEX_HTML[] PROGMEM = R"rawliteral(<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Smart Temp Local</title>
<style>
:root{--bg:#0f172a;--card:#1e293b;--line:#334155;--txt:#f8fafc;--mut:#94a3b8;--ok:#22c55e;--warn:#f59e0b;--hot:#ef4444;--pri:#3b82f6}
*{box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif}
body{margin:0;background:var(--bg);color:var(--txt);padding:14px}
.wrap{max-inline-size:480px;margin:0 auto;display:grid;gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.top{display:flex;justify-content:space-between;align-items:center;gap:8px}
h1{font-size:17px;margin:0}
.sub{font-size:12px;color:var(--mut);margin-block-start:2px}
.badge{padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;background:#334155}
.NORMAL{background:#14532d;color:#86efac}.HANGAT{background:#78350f;color:#fde68a}.PANAS{background:#7f1d1d;color:#fecaca}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-block-start:10px}
.metric{background:#0f172a;border:1px solid var(--line);border-radius:10px;padding:10px}
.lbl{font-size:11px;color:var(--mut);text-transform:uppercase}
.val{font-size:24px;font-weight:700;margin-block-start:2px}
.row{display:flex;gap:8px;flex-wrap:wrap;margin-block-start:10px}
button{flex:1;min-inline-size:92px;padding:10px 12px;border:0;border-radius:10px;font-weight:600;color:#fff;background:#334155;cursor:pointer}
button.pri{background:var(--pri)}button.ok{background:#16a34a}button.hot{background:#dc2626}button.warn{background:#d97706}
button:disabled{opacity:.45;cursor:not-allowed}
input,select{inline-size:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:#0f172a;color:var(--txt);margin-block-start:6px}
.msg{font-size:12px;color:#93c5fd;min-block-size:16px;margin-block-start:8px}
h2{font-size:14px;margin:0 0 6px}
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div class="top">
      <div>
        <h1>Smart Temp Monitor</h1>
        <div class="sub" id="net">Mode Lokal (192.168.4.1)</div>
      </div>
      <span class="badge" id="st">--</span>
    </div>
    <div class="grid">
      <div class="metric"><div class="lbl">Suhu</div><div class="val" id="temp">--.-°C</div></div>
      <div class="metric"><div class="lbl">Kelembapan</div><div class="val" id="hum">--%</div></div>
      <div class="metric"><div class="lbl">Kipas</div><div class="val" id="fan">--</div></div>
      <div class="metric"><div class="lbl">Mode / Batas</div><div class="val" style="font-size:17px" id="mode">--</div></div>
    </div>
  </div>

  <div class="card">
    <h2>Kontrol Kipas &amp; Otomatisasi</h2>
    <div class="row">
      <button class="ok" onclick="ctrl({mode:'MANUAL',relay:'ON'})">Kipas ON</button>
      <button class="hot" onclick="ctrl({mode:'MANUAL',relay:'OFF'})">Kipas OFF</button>
    </div>
    <div class="row">
      <button class="pri" onclick="ctrl({mode:'AUTO'})">Mode AUTO</button>
      <button onclick="ctrl({mode:'MANUAL'})">Mode MANUAL</button>
    </div>
    <div class="row">
      <button class="warn" onclick="ctrl({buzzer:'MUTE'})">Mute Buzzer</button>
      <button onclick="ctrl({buzzer:'UNMUTE'})">Unmute Buzzer</button>
    </div>
    <div class="row" style="align-items:flex-end">
      <div style="flex:2">
        <label class="lbl" for="thr">Batas Suhu Panas (°C)</label>
        <input id="thr" type="number" min="15" max="50" step="0.5" value="35.0">
      </div>
      <button class="pri" style="flex:1" onclick="saveThr()">Simpan</button>
    </div>
    <div class="msg" id="cmsg"></div>
  </div>

  <div class="card">
    <h2>Pengaturan Wi-Fi Utama</h2>
    <div class="row">
      <button class="pri" id="scanBtn" onclick="scanWifi()">Scan Wi-Fi</button>
      <button onclick="resetWifi()">Reset Default</button>
    </div>
    <select id="ssids" onchange="pickSsid()"><option value="">-- Pilih jaringan hasil scan --</option></select>
    <label class="lbl" for="ssid" style="display:block;margin-block-start:8px">SSID Wi-Fi (2.4 GHz)</label>
    <input id="ssid" maxlength="32" placeholder="Nama Wi-Fi / Hotspot HP">
    <label class="lbl" for="pass" style="display:block;margin-block-start:8px">Password Wi-Fi</label>
    <input id="pass" type="password" maxlength="64" placeholder="Kosongkan jika tanpa password">
    <div class="row">
      <button class="ok" onclick="saveWifi()">Simpan &amp; Hubungkan</button>
    </div>
    <div class="msg" id="wmsg"></div>
  </div>
</div>
<script>
const $=id=>document.getElementById(id);
let thrDirty=false;
$('thr').addEventListener('input',()=>{thrDirty=true;});

function render(d){
  $('temp').textContent=d.sensor_ok?Number(d.suhu).toFixed(1)+'°C':'ERR';
  $('hum').textContent=d.has_humidity?Number(d.kelembapan).toFixed(0)+'%':'N/A';
  $('fan').textContent=d.kipas+(d.buzzer_muted?' (MUTE)':'');
  $('mode').textContent=d.mode+' / '+Number(d.threshold).toFixed(1)+'°C';
  if(!thrDirty)$('thr').value=Number(d.threshold).toFixed(1);
  const st=$('st');st.textContent=d.status;st.className='badge '+d.status;
  $('net').textContent=d.wifi_connected
    ?('Wi-Fi OK: '+d.active_ssid+' ('+d.sta_ip+')')
    :('AP: 192.168.4.1 | Target: '+(d.active_ssid||'-'));
}

async function refresh(){
  try{
    const r=await fetch('/api/status');
    if(r.ok)render(await r.json());
  }catch(_){}
}

async function ctrl(p){
  const body=new URLSearchParams(p);
  try{
    const r=await fetch('/api/control',{method:'POST',body});
    const d=await r.json();
    render(d);
    $('cmsg').textContent='Perintah diterapkan: '+d.mode+', Kipas '+d.kipas;
  }catch(e){$('cmsg').textContent='Gagal mengirim perintah';}
}

function saveThr(){
  thrDirty=false;
  ctrl({threshold:$('thr').value});
}

function pickSsid(){
  if($('ssids').value)$('ssid').value=$('ssids').value;
}

async function scanWifi(){
  $('scanBtn').disabled=true;
  $('wmsg').textContent='Memindai Wi-Fi sekitar...';
  try{
    const r=await fetch('/api/scan');
    const d=await r.json();
    const sel=$('ssids');
    sel.innerHTML='<option value="">-- Pilih jaringan ('+(d.networks||[]).length+') --</option>';
    (d.networks||[]).forEach(n=>{
      const o=document.createElement('option');
      o.value=n.ssid;
      o.textContent=n.ssid+' ('+n.rssi+' dBm)'+(n.secure?' *':'');
      sel.appendChild(o);
    });
    $('wmsg').textContent='Scan selesai.';
  }catch(e){$('wmsg').textContent='Gagal scan Wi-Fi.';}
  $('scanBtn').disabled=false;
}

async function saveWifi(){
  const ssid=$('ssid').value.trim();
  const password=$('pass').value;
  if(!ssid){$('wmsg').textContent='SSID wajib diisi.';return;}
  $('wmsg').textContent='Menyimpan & menghubungkan...';
  try{
    const r=await fetch('/api/wifi',{method:'POST',body:new URLSearchParams({ssid,password})});
    const d=await r.json();
    $('wmsg').textContent=d.message||(d.ok?'Tersimpan':'Gagal');
    setTimeout(refresh,2500);
  }catch(e){$('wmsg').textContent='Gagal menyimpan Wi-Fi.';}
}

async function resetWifi(){
  try{
    const r=await fetch('/api/wifi/reset',{method:'POST'});
    const d=await r.json();
    $('wmsg').textContent=d.message||'Wi-Fi di-reset.';
    setTimeout(refresh,1500);
  }catch(e){$('wmsg').textContent='Gagal reset Wi-Fi.';}
}

refresh();
setInterval(refresh,2000);
</script>
</body>
</html>
)rawliteral";

  String buildStatusJson(const SystemState& state) {
    JsonDocument doc;
    doc["suhu"] = state.hasTemperature ? roundf(state.temperatureC * 100.0f) / 100.0f : 0.0f;
    doc["kelembapan"] = state.hasHumidity ? roundf(state.humidityPct * 10.0f) / 10.0f : 0.0f;
    doc["sensor_ok"] = state.hasTemperature;
    doc["has_humidity"] = state.hasHumidity;
    doc["kipas"] = state.relayOn ? "ON" : "OFF";
    doc["mode"] = state.modeAuto ? "AUTO" : "MANUAL";
    doc["threshold"] = roundf(state.thresholdC * 10.0f) / 10.0f;
    doc["status"] = alertLevelToStr(state.alertLevel);
    doc["buzzer_muted"] = state.buzzerMuted;
    doc["wifi_connected"] = state.wifiConnected;
    doc["sta_ip"] = state.deviceIp;
    doc["active_ssid"] = state.activeSsid;
    doc["ap_active"] = state.localApActive;
    doc["ap_ip"] = "192.168.4.1";

    String out;
    serializeJson(doc, out);
    return out;
  }

  void handleRoot() {
    g_server.send_P(200, "text/html; charset=utf-8", INDEX_HTML);
  }

  void handleStatus() {
    if (!g_state) {
      g_server.send(500, "application/json", "{\"error\":\"uninitialized\"}");
      return;
    }
    g_server.send(200, "application/json", buildStatusJson(*g_state));
  }

  void handleControl() {
    if (!g_state) {
      g_server.send(500, "application/json", "{\"error\":\"uninitialized\"}");
      return;
    }

    String modeVal = g_server.hasArg("mode") ? g_server.arg("mode") : "";
    String relayVal = g_server.hasArg("relay") ? g_server.arg("relay") : "";
    String thrVal = g_server.hasArg("threshold") ? g_server.arg("threshold") : "";
    String buzVal = g_server.hasArg("buzzer") ? g_server.arg("buzzer") : "";

    if (modeVal.isEmpty() && relayVal.isEmpty() && thrVal.isEmpty() && buzVal.isEmpty() && g_server.hasArg("plain")) {
      JsonDocument req;
      if (deserializeJson(req, g_server.arg("plain")) == DeserializationError::Ok) {
        if (req["mode"].is<const char*>()) modeVal = req["mode"].as<const char*>();
        if (req["relay"].is<const char*>()) relayVal = req["relay"].as<const char*>();
        if (req["threshold"].is<float>() || req["threshold"].is<const char*>()) {
          thrVal = req["threshold"].as<String>();
        }
        if (req["buzzer"].is<const char*>()) buzVal = req["buzzer"].as<const char*>();
      }
    }

    modeVal.trim();
    modeVal.toUpperCase();
    relayVal.trim();
    relayVal.toUpperCase();
    thrVal.trim();
    buzVal.trim();
    buzVal.toUpperCase();

    if (modeVal == "AUTO") {
      Automation::setMode(*g_state, true);
    } else if (modeVal == "MANUAL") {
      Automation::setMode(*g_state, false);
    }

    if (relayVal == "ON" || relayVal == "1" || relayVal == "TRUE") {
      Automation::setManualRelay(*g_state, true);
    } else if (relayVal == "OFF" || relayVal == "0" || relayVal == "FALSE") {
      Automation::setManualRelay(*g_state, false);
    }

    if (!thrVal.isEmpty()) {
      float v = thrVal.toFloat();
      if (v >= MIN_THRESHOLD_C && v <= MAX_THRESHOLD_C) {
        Automation::setThreshold(*g_state, v);
      }
    }

    if (buzVal == "MUTE" || buzVal == "OFF") {
      g_state->buzzerMuted = true;
    } else if (buzVal == "UNMUTE" || buzVal == "ON") {
      g_state->buzzerMuted = false;
    }

    Actuators::apply(*g_state);
    Network::publishNow(*g_state);
    g_server.send(200, "application/json", buildStatusJson(*g_state));
  }

  void handleScan() {
    int count = WiFi.scanNetworks(false, false);
    JsonDocument doc;
    JsonArray arr = doc["networks"].to<JsonArray>();

    if (count > 0) {
      // Sort indices descending by RSSI and deduplicate SSIDs
      int indices[32];
      int usable = count > 32 ? 32 : count;
      for (int i = 0; i < usable; i++) indices[i] = i;
      for (int i = 0; i < usable - 1; i++) {
        for (int j = i + 1; j < usable; j++) {
          if (WiFi.RSSI(indices[j]) > WiFi.RSSI(indices[i])) {
            int tmp = indices[i];
            indices[i] = indices[j];
            indices[j] = tmp;
          }
        }
      }

      int added = 0;
      for (int i = 0; i < usable && added < 12; i++) {
        int idx = indices[i];
        String ssid = WiFi.SSID(idx);
        ssid.trim();
        if (ssid.isEmpty()) continue;

        bool dup = false;
        for (JsonObject existing : arr) {
          if (ssid == existing["ssid"].as<const char*>()) {
            dup = true;
            break;
          }
        }
        if (dup) continue;

        JsonObject net = arr.add<JsonObject>();
        net["ssid"] = ssid;
        net["rssi"] = WiFi.RSSI(idx);
        net["secure"] = (WiFi.encryptionType(idx) != ENC_TYPE_NONE);
        added++;
      }
    }
    WiFi.scanDelete();

    String out;
    serializeJson(doc, out);
    g_server.send(200, "application/json", out);
  }

  void handleWifiSave() {
    if (!g_state) {
      g_server.send(500, "application/json", "{\"ok\":false,\"message\":\"Uninitialized\"}");
      return;
    }

    String ssid = g_server.hasArg("ssid") ? g_server.arg("ssid") : "";
    String pass = g_server.hasArg("password") ? g_server.arg("password") : "";

    if (ssid.isEmpty() && g_server.hasArg("plain")) {
      JsonDocument req;
      if (deserializeJson(req, g_server.arg("plain")) == DeserializationError::Ok) {
        if (req["ssid"].is<const char*>()) ssid = req["ssid"].as<const char*>();
        if (req["password"].is<const char*>()) pass = req["password"].as<const char*>();
      }
    }

    ssid.trim();
    if (ssid.length() < 1 || ssid.length() > 32) {
      g_server.send(400, "application/json", "{\"ok\":false,\"message\":\"SSID harus 1-32 karakter.\"}");
      return;
    }
    if (pass.length() != 0 && (pass.length() < 8 || pass.length() > 64)) {
      g_server.send(400, "application/json", "{\"ok\":false,\"message\":\"Password harus kosong atau 8-64 karakter.\"}");
      return;
    }

    Network::saveWifiCredentials(*g_state, ssid.c_str(), pass.c_str());
    g_server.send(200, "application/json", "{\"ok\":true,\"message\":\"Wi-Fi disimpan, mencoba menghubungkan...\"}");
  }

  void handleWifiReset() {
    if (!g_state) {
      g_server.send(500, "application/json", "{\"ok\":false,\"message\":\"Uninitialized\"}");
      return;
    }
    Network::resetWifiCredentials(*g_state);
    g_server.send(200, "application/json", "{\"ok\":true,\"message\":\"Kembali ke Wi-Fi default (secrets.h).\"}");
  }

  void handleNotFound() {
    g_server.sendHeader("Location", "http://192.168.4.1/", true);
    g_server.send(302, "text/plain", "");
  }
}

namespace LocalPortal {

void begin(SystemState& state) {
  g_state = &state;
  if (!g_routesRegistered) {
    g_server.on("/", HTTP_GET, handleRoot);
    g_server.on("/api/status", HTTP_GET, handleStatus);
    g_server.on("/api/control", HTTP_POST, handleControl);
    g_server.on("/api/scan", HTTP_GET, handleScan);
    g_server.on("/api/wifi", HTTP_POST, handleWifiSave);
    g_server.on("/api/wifi/reset", HTTP_POST, handleWifiReset);
    g_server.onNotFound(handleNotFound);
    g_routesRegistered = true;
  }

  IPAddress apIp(192, 168, 4, 1);
  g_dns.setErrorReplyCode(DNSReplyCode::NoError);
  g_dns.start(53, "*", apIp);
  g_server.begin();
  g_running = true;
}

void end() {
  if (!g_running) return;
  g_dns.stop();
  g_server.stop();
  g_running = false;
}

void loop() {
  if (!g_running) return;
  g_dns.processNextRequest();
  g_server.handleClient();
}

bool isRunning() {
  return g_running;
}

} // namespace LocalPortal
