// Supabase Edge Function: telegram-bot (Monitoring & Kontrol Interaktif via Telegram)
// Aktifkan Telegram Webhook ke:
//   https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<PROJECT>.supabase.co/functions/v1/telegram-bot

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

interface SensorTelemetry {
  suhu?: number;
  kelembapan?: number;
  kipas?: string;
  mode?: string;
  threshold?: number;
  status?: string;
  buzzer_muted?: boolean;
  sensor_ok?: boolean;
  has_humidity?: boolean;
}

interface MqttSessionResult {
  ok: boolean;
  deviceStatus: "online" | "offline" | "unknown";
  sensor: SensorTelemetry | null;
  error?: string;
}

interface TemperatureLogRow {
  created_at: string;
  temperature: number;
  humidity: number;
  relay_status: boolean;
  alert_status: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function formatWIB(isoDate?: string): string {
  const date = isoDate ? new Date(isoDate) : new Date();
  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatted.replace(/\./g, ":")} WIB`;
}

function isChatAllowed(chatId: number | string): boolean {
  const raw = (Deno.env.get("TELEGRAM_ALLOWED_CHAT_IDS") ?? "").trim();
  if (!raw) return true;
  const allowed = raw.split(",").map((s) => s.trim()).filter(Boolean);
  return allowed.includes(String(chatId));
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function encodeUtf8(str: string): Uint8Array {
  const body = encoder.encode(str);
  const out = new Uint8Array(2 + body.length);
  out[0] = (body.length >> 8) & 0xff;
  out[1] = body.length & 0xff;
  out.set(body, 2);
  return out;
}

function encodeRemainingLength(len: number): Uint8Array {
  const bytes: number[] = [];
  let x = len;
  do {
    let d = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) d |= 0x80;
    bytes.push(d);
  } while (x > 0);
  return new Uint8Array(bytes);
}

function buildMqttPacket(headerByte: number, bodyParts: Uint8Array[]): Uint8Array {
  const totalLen = bodyParts.reduce((acc, part) => acc + part.length, 0);
  const remLen = encodeRemainingLength(totalLen);
  const out = new Uint8Array(1 + remLen.length + totalLen);
  out[0] = headerByte;
  out.set(remLen, 1);
  let offset = 1 + remLen.length;
  for (const part of bodyParts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function buildConnectPacket(clientId: string, username: string, password: string): Uint8Array {
  let flags = 0x02; // Clean session
  const parts: Uint8Array[] = [];
  const protoHeader = new Uint8Array([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x00, 0x00, 0x1e]);
  parts.push(protoHeader, encodeUtf8(clientId));
  if (username) {
    flags |= 0x80;
    parts.push(encodeUtf8(username));
    if (password) {
      flags |= 0x40;
      parts.push(encodeUtf8(password));
    }
  }
  protoHeader[7] = flags;
  return buildMqttPacket(0x10, parts);
}

function buildSubscribePacket(packetId: number, topics: string[]): Uint8Array {
  const parts: Uint8Array[] = [new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff])];
  for (const t of topics) {
    parts.push(encodeUtf8(t), new Uint8Array([0x00])); // QoS 0
  }
  return buildMqttPacket(0x82, parts);
}

function buildPublishPacket(packetId: number, topic: string, payload: string): Uint8Array {
  return buildMqttPacket(0x32, [ // PUBLISH, QoS 1
    encodeUtf8(topic),
    new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]),
    encoder.encode(payload),
  ]);
}

function tryPopPacket(buf: Uint8Array): {
  headerByte: number;
  payload: Uint8Array;
  rest: Uint8Array;
} | null {
  if (buf.length < 2) return null;
  let multiplier = 1;
  let remLen = 0;
  let idx = 1;
  while (true) {
    if (idx >= buf.length) return null;
    const digit = buf[idx++];
    remLen += (digit & 0x7f) * multiplier;
    if ((digit & 0x80) === 0) break;
    multiplier *= 128;
    if (idx > 5) return null;
  }
  const totalLen = idx + remLen;
  if (buf.length < totalLen) return null;
  return {
    headerByte: buf[0],
    payload: buf.slice(idx, totalLen),
    rest: buf.slice(totalLen),
  };
}

async function runMqttSession(
  commands: Array<{ topic: string; payload: string }>,
): Promise<MqttSessionResult> {
  const wsUrl = Deno.env.get("MQTT_WS_URL") ?? "wss://broker.emqx.io:8084/mqtt";
  const prefix = (Deno.env.get("MQTT_TOPIC_PREFIX") ?? "smkn1boyolangu/kel1").replace(/\/+$/, "");
  const username = Deno.env.get("MQTT_USERNAME") ?? "";
  const password = Deno.env.get("MQTT_PASSWORD") ?? "";
  const statusTopic = `${prefix}/status`;
  const sensorTopic = `${prefix}/sensor`;

  return await new Promise<MqttSessionResult>((resolve) => {
    let settled = false;
    let buffer: Uint8Array = new Uint8Array(0);
    let deviceStatus: "online" | "offline" | "unknown" = "unknown";
    let sensor: SensorTelemetry | null = null;
    let nextPacketId = 10;
    const pendingPubAcks = new Map<number, () => void>();
    let onConnAck: ((rc: number) => void) | null = null;
    let onSubAck: (() => void) | null = null;

    const ws = new WebSocket(wsUrl, ["mqtt"]);
    ws.binaryType = "arraybuffer";

    const finish = (ok: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(new Uint8Array([0xe0, 0x00])); // DISCONNECT
          ws.close();
        }
      } catch {
        // ignore close error
      }
      resolve({ ok, deviceStatus, sensor, error });
    };

    const hardTimer = setTimeout(() => {
      finish(false, "MQTT timeout");
    }, 6000);

    const handlePacket = (headerByte: number, body: Uint8Array) => {
      const type = headerByte >> 4;
      if (type === 2 && body.length >= 2) { // CONNACK
        onConnAck?.(body[1]);
      } else if (type === 9) { // SUBACK
        onSubAck?.();
      } else if (type === 4 && body.length >= 2) { // PUBACK
        const pid = (body[0] << 8) | body[1];
        const cb = pendingPubAcks.get(pid);
        if (cb) {
          pendingPubAcks.delete(pid);
          cb();
        }
      } else if (type === 3 && body.length >= 2) { // PUBLISH
        const qos = (headerByte >> 1) & 0x03;
        const topicLen = (body[0] << 8) | body[1];
        let pos = 2 + topicLen;
        if (pos > body.length) return;
        const topic = decoder.decode(body.slice(2, pos));
        if (qos > 0) pos += 2;
        if (pos > body.length) return;
        const msg = decoder.decode(body.slice(pos));

        if (topic === statusTopic) {
          const v = msg.trim().toLowerCase();
          if (v === "online" || v === "offline") deviceStatus = v;
        } else if (topic === sensorTopic) {
          try {
            sensor = JSON.parse(msg) as SensorTelemetry;
          } catch {
            // ignore malformed JSON
          }
        }
      }
    };

    ws.onmessage = (ev) => {
      if (typeof ev.data === "string") return;
      const chunk = new Uint8Array(ev.data as ArrayBuffer);
      buffer = concatBytes(buffer, chunk);
      while (true) {
        const pkt = tryPopPacket(buffer);
        if (!pkt) break;
        buffer = pkt.rest;
        handlePacket(pkt.headerByte, pkt.payload);
      }
    };

    ws.onerror = () => finish(false, "WebSocket error");
    ws.onclose = () => {
      if (!settled) finish(false, "WebSocket closed early");
    };

    ws.onopen = async () => {
      try {
        const clientId = `tg-bot-${crypto.randomUUID().slice(0, 8)}`;
        await new Promise<void>((res, rej) => {
          onConnAck = (rc) => (rc === 0 ? res() : rej(new Error(`CONNACK rc=${rc}`)));
          ws.send(buildConnectPacket(clientId, username, password));
        });

        await new Promise<void>((res) => {
          onSubAck = res;
          ws.send(buildSubscribePacket(1, [statusTopic, sensorTopic]));
        });

        // Tunggu retained status & sensor dari broker
        await new Promise((r) => setTimeout(r, 350));

        for (const cmd of commands) {
          const pid = nextPacketId++;
          await new Promise<void>((res) => {
            const t = setTimeout(res, 1500);
            pendingPubAcks.set(pid, () => {
              clearTimeout(t);
              res();
            });
            ws.send(buildPublishPacket(pid, cmd.topic, cmd.payload));
          });
        }

        if (commands.length > 0 && deviceStatus === "online") {
          // Tunggu pantulan telemetry terbaru dari ESP8266
          await new Promise((r) => setTimeout(r, 500));
        }

        finish(true);
      } catch (err) {
        finish(false, err instanceof Error ? err.message : "MQTT failed");
      }
    };
  });
}

async function callTelegram(botToken: string, method: string, payload: Record<string, unknown>) {
  const resp = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const text = await resp.text();
  return { ok: resp.ok, text };
}

function buildActionKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🌀 Kipas ON", callback_data: "fan_on" },
        { text: "⏹️ Kipas OFF", callback_data: "fan_off" },
      ],
      [
        { text: "🤖 Mode AUTO", callback_data: "mode_auto" },
        { text: "🔇 Mute", callback_data: "buzzer_mute" },
        { text: "🔊 Unmute", callback_data: "buzzer_unmute" },
      ],
      [
        { text: "🔄 Refresh Status", callback_data: "refresh" },
      ],
    ],
  };
}

function buildActionPanelText(
  mqtt: MqttSessionResult,
  dbFallback: TemperatureLogRow | null,
  actionNote?: string,
): string {
  const onlineBadge = mqtt.deviceStatus === "online"
    ? "🟢 ONLINE"
    : mqtt.deviceStatus === "offline"
    ? "🔴 OFFLINE"
    : "⚪ TIDAK DIKETAHUI";

  const s = mqtt.sensor;
  const lines = [
    "🎛️ *Panel Kontrol Smart Temp Monitor*",
    `Alat: ${onlineBadge}`,
  ];

  if (s && typeof s.suhu === "number") {
    const tempTxt = s.sensor_ok === false ? "ERR" : `${s.suhu.toFixed(1)}°C`;
    const humTxt = s.has_humidity !== false && typeof s.kelembapan === "number" && s.kelembapan > 0
      ? `${s.kelembapan.toFixed(0)}%`
      : "N/A";
    const buzzerTxt = s.buzzer_muted ? "MUTE" : "AKTIF";
    lines.push(
      `Suhu: *${tempTxt}* | Kelembapan: *${humTxt}*`,
      `Status: *${s.status ?? "-"}* | Kipas: *${s.kipas ?? "-"}*`,
      `Mode: *${s.mode ?? "-"}* | Batas: *${Number(s.threshold ?? 35).toFixed(1)}°C* | Buzzer: *${buzzerTxt}*`,
    );
  } else if (dbFallback) {
    const humTxt = Number(dbFallback.humidity) > 0 ? `${Number(dbFallback.humidity).toFixed(0)}%` : "N/A";
    lines.push(
      `Suhu (log terakhir): *${Number(dbFallback.temperature).toFixed(1)}°C* | Kelembapan: *${humTxt}*`,
      `Status: *${dbFallback.alert_status}* | Kipas: *${dbFallback.relay_status ? "ON" : "OFF"}*`,
    );
  } else {
    lines.push("ℹ️ Data sensor belum tersedia.");
  }

  lines.push(`Diperbarui: ${formatWIB()}`);
  if (actionNote) {
    lines.push("", `_${actionNote}_`);
  }
  return lines.join("\n");
}

async function fetchLatestLog(supabaseUrl: string, serviceRoleKey: string): Promise<TemperatureLogRow | null> {
  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const { data, error } = await supabase
    .from("temperature_logs")
    .select("created_at, temperature, humidity, relay_status, alert_status")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return data as TemperatureLogRow;
}

function getActionMeta(action: string, prefix: string): {
  commands: Array<{ topic: string; payload: string }>;
  toast: string;
  note: string;
} | null {
  switch (action) {
    case "fan_on":
      return {
        commands: [
          { topic: `${prefix}/control/mode`, payload: "MANUAL" },
          { topic: `${prefix}/control/relay`, payload: "ON" },
        ],
        toast: "Kipas dinyalakan (Mode MANUAL)",
        note: "Aksi terakhir: Kipas ON (MANUAL)",
      };
    case "fan_off":
      return {
        commands: [
          { topic: `${prefix}/control/mode`, payload: "MANUAL" },
          { topic: `${prefix}/control/relay`, payload: "OFF" },
        ],
        toast: "Kipas dimatikan (Mode MANUAL)",
        note: "Aksi terakhir: Kipas OFF (MANUAL)",
      };
    case "mode_auto":
      return {
        commands: [{ topic: `${prefix}/control/mode`, payload: "AUTO" }],
        toast: "Mode dikembalikan ke AUTO",
        note: "Aksi terakhir: Mode AUTO",
      };
    case "buzzer_mute":
      return {
        commands: [{ topic: `${prefix}/control/buzzer`, payload: "MUTE" }],
        toast: "Buzzer di-mute",
        note: "Aksi terakhir: Buzzer MUTE",
      };
    case "buzzer_unmute":
      return {
        commands: [{ topic: `${prefix}/control/buzzer`, payload: "UNMUTE" }],
        toast: "Buzzer diaktifkan kembali",
        note: "Aksi terakhir: Buzzer UNMUTE",
      };
    case "refresh":
      return {
        commands: [],
        toast: "Status diperbarui",
        note: "Status diperbarui",
      };
    default:
      return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("OK", { status: 200 });
  }

  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!botToken || !supabaseUrl || !serviceRoleKey) {
    return new Response("Missing env", { status: 500 });
  }

  const prefix = (Deno.env.get("MQTT_TOPIC_PREFIX") ?? "smkn1boyolangu/kel1").replace(/\/+$/, "");
  const update = await req.json().catch(() => null);

  // 1. Handle klik tombol Inline Keyboard (/actions)
  if (update?.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat?.id;
    const messageId = cq.message?.message_id;
    const data: string = cq.data ?? "";

    if (!chatId || !messageId) {
      return new Response("OK", { status: 200 });
    }
    if (!isChatAllowed(chatId)) {
      await callTelegram(botToken, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: "Chat tidak diizinkan.",
        show_alert: true,
      });
      return new Response("OK", { status: 200 });
    }

    const meta = getActionMeta(data, prefix);
    if (!meta) {
      await callTelegram(botToken, "answerCallbackQuery", { callback_query_id: cq.id });
      return new Response("OK", { status: 200 });
    }

    const mqtt = await runMqttSession(meta.commands);
    const dbFallback = mqtt.sensor ? null : await fetchLatestLog(supabaseUrl, serviceRoleKey);

    const toastText = !mqtt.ok
      ? "Gagal terhubung ke MQTT broker."
      : (meta.commands.length > 0 && mqtt.deviceStatus === "offline")
      ? "Alat sedang OFFLINE. Perintah dicoba kirim."
      : meta.toast;

    await callTelegram(botToken, "answerCallbackQuery", {
      callback_query_id: cq.id,
      text: toastText,
    });

    const note = mqtt.ok
      ? (meta.commands.length > 0 && mqtt.deviceStatus === "offline"
        ? "Alat sedang OFFLINE — perintah tidak dapat dieksekusi alat sebelum online."
        : meta.note)
      : "Koneksi MQTT gagal, silakan coba lagi.";

    await callTelegram(botToken, "editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text: buildActionPanelText(mqtt, dbFallback, note),
      parse_mode: "Markdown",
      reply_markup: buildActionKeyboard(),
    });

    return new Response("OK", { status: 200 });
  }

  // 2. Handle pesan teks / slash commands
  const chatId = update?.message?.chat?.id;
  const rawText: string = (update?.message?.text ?? "").trim();

  if (!chatId || !rawText) {
    return new Response("OK", { status: 200 });
  }

  if (!isChatAllowed(chatId)) {
    await callTelegram(botToken, "sendMessage", {
      chat_id: chatId,
      text: "⛔ Chat ID ini tidak terdaftar untuk mengontrol perangkat.",
    });
    return new Response("OK", { status: 200 });
  }

  const parts = rawText.split(/\s+/);
  const cmd = parts[0].toLowerCase().replace(/@[a-z0-9_]+$/i, "");
  const arg = parts[1] ?? "";

  if (cmd === "/actions" || cmd === "/action" || cmd === "/kontrol" || cmd === "/kipas") {
    const mqtt = await runMqttSession([]);
    const dbFallback = mqtt.sensor ? null : await fetchLatestLog(supabaseUrl, serviceRoleKey);
    await callTelegram(botToken, "sendMessage", {
      chat_id: chatId,
      text: buildActionPanelText(mqtt, dbFallback),
      parse_mode: "Markdown",
      reply_markup: buildActionKeyboard(),
    });
    return new Response("OK", { status: 200 });
  }

  if (cmd === "/threshold" || cmd === "/batas") {
    const val = Number(arg.replace(",", "."));
    if (!arg || Number.isNaN(val) || val < 15.0 || val > 50.0) {
      await callTelegram(botToken, "sendMessage", {
        chat_id: chatId,
        text: "⚠️ Format salah. Gunakan `/threshold <angka>` antara `15` sampai `50` °C.\nContoh: `/threshold 32`",
        parse_mode: "Markdown",
      });
      return new Response("OK", { status: 200 });
    }
    const formattedVal = val.toFixed(1);
    const mqtt = await runMqttSession([{ topic: `${prefix}/control/threshold`, payload: formattedVal }]);
    const reply = !mqtt.ok
      ? "❌ Gagal terhubung ke MQTT broker."
      : mqtt.deviceStatus === "offline"
      ? `⚠️ Batas suhu *${formattedVal}°C* dikirim ke MQTT, tetapi alat sedang *OFFLINE*.`
      : `✅ Batas suhu panas diubah ke *${formattedVal}°C*.`;
    await callTelegram(botToken, "sendMessage", {
      chat_id: chatId,
      text: reply,
      parse_mode: "Markdown",
    });
    return new Response("OK", { status: 200 });
  }

  const shortcutMap: Record<string, string> = {
    "/kipas_on": "fan_on",
    "/fan_on": "fan_on",
    "/kipas_off": "fan_off",
    "/fan_off": "fan_off",
    "/auto": "mode_auto",
    "/mute": "buzzer_mute",
    "/unmute": "buzzer_unmute",
  };
  if (shortcutMap[cmd]) {
    const meta = getActionMeta(shortcutMap[cmd], prefix)!;
    const mqtt = await runMqttSession(meta.commands);
    const reply = !mqtt.ok
      ? "❌ Gagal terhubung ke MQTT broker."
      : mqtt.deviceStatus === "offline"
      ? `⚠️ Perintah dikirim, tetapi alat sedang *OFFLINE*.\nKetik /actions untuk panel kontrol.`
      : `✅ ${meta.toast}.\nKetik /actions untuk membuka panel kontrol.`;
    await callTelegram(botToken, "sendMessage", {
      chat_id: chatId,
      text: reply,
      parse_mode: "Markdown",
    });
    return new Response("OK", { status: 200 });
  }

  if (cmd === "/status" || cmd === "status" || cmd === "cek" || cmd === "suhu") {
    const data = await fetchLatestLog(supabaseUrl, serviceRoleKey);
    if (!data) {
      await callTelegram(botToken, "sendMessage", {
        chat_id: chatId,
        text: "ℹ️ Belum ada data suhu yang tercatat di database.",
      });
      return new Response("OK", { status: 200 });
    }

    const icon = data.alert_status === "PANAS" ? "🔥" : data.alert_status === "HANGAT" ? "🌤️" : "✅";
    const humText = Number(data.humidity) > 0 ? `${Number(data.humidity).toFixed(0)}%` : "N/A";
    await callTelegram(botToken, "sendMessage", {
      chat_id: chatId,
      text: [
        `${icon} *Status Ruangan Terkini*`,
        `Suhu: *${Number(data.temperature).toFixed(1)}°C*`,
        `Kelembapan: *${humText}*`,
        `Status: *${data.alert_status}*`,
        `Kipas/Relay: *${data.relay_status ? "MENYALA (ON)" : "MATI (OFF)"}*`,
        `Terakhir diperbarui: ${formatWIB(data.created_at)}`,
      ].join("\n"),
      parse_mode: "Markdown",
    });
    return new Response("OK", { status: 200 });
  }

  await callTelegram(botToken, "sendMessage", {
    chat_id: chatId,
    text: [
      "🌡️ *Smart Temp Monitor Bot*",
      "Sistem Monitoring & Otomatisasi Suhu Ruangan",
      "",
      "Perintah tersedia:",
      "• `/actions` — Panel tombol *Kipas ON/OFF, Mode AUTO, Mute/Unmute*",
      "• `/status` atau `cek` — Cek suhu, kelembapan, & status kipas terakhir",
      "• `/threshold <angka>` — Ubah batas suhu panas (`15`–`50` °C)",
      "• `/help` — Tampilkan daftar perintah",
    ].join("\n"),
    parse_mode: "Markdown",
  });
  return new Response("OK", { status: 200 });
});
