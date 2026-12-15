// Supabase Edge Function: telegram-alert
// Dipicu otomatis oleh Supabase Database Webhook (INSERT pada public.temperature_logs)
//
// Environment Secrets yang wajib diatur di Supabase:
//   TELEGRAM_BOT_TOKEN      : Token dari @BotFather
//   TELEGRAM_CHAT_ID        : Chat ID / Group ID tujuan peringatan
//   ALERT_THRESHOLD_LABEL   : (Opsional) Label batas suhu default, mis. "30"
//   ALERT_COOLDOWN_SECONDS  : (Opsional) Jeda minimal antar pesan, default 180 detik
//   WEBHOOK_SECRET          : (Opsional) Header x-webhook-secret untuk keamanan ekstra
//   MOBILE_PUBLISHABLE_KEY  : (Opsional) Key publishable klien untuk validasi tombol uji (?test=true)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-webhook-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLIENT_TEST_COOLDOWN_MS = 15_000;
let lastClientTestSentMs = 0;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

interface TemperatureLogRecord {
  id?: number;
  created_at?: string;
  temperature: number;
  humidity: number;
  relay_status: boolean;
  alert_status: "NORMAL" | "HANGAT" | "PANAS" | string;
}

interface WebhookPayload {
  type?: string;
  table?: string;
  record?: TemperatureLogRecord;
  test?: boolean;
}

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const rawBody = await req.text();
  let payload: WebhookPayload = {};
  if (rawBody.trim().length > 0) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }
  }

  const isTest = payload.test === true || new URL(req.url).searchParams.get("test") === "true";

  // Validasi dua jalur: webhook DB wajib x-webhook-secret; tombol uji mobile (test=true) terima webhook secret atau apikey proyek
  const expectedSecret = Deno.env.get("WEBHOOK_SECRET");
  const hasValidWebhookSecret = Boolean(
    expectedSecret && req.headers.get("x-webhook-secret") === expectedSecret
  );

  if (expectedSecret && !hasValidWebhookSecret) {
    if (!isTest) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const providedApiKey = req.headers.get("apikey")?.trim() ?? "";
    const allowedKeys = [
      Deno.env.get("SUPABASE_ANON_KEY")?.trim(),
      Deno.env.get("MOBILE_PUBLISHABLE_KEY")?.trim(),
    ].filter((k): k is string => Boolean(k));

    if (!providedApiKey || !allowedKeys.includes(providedApiKey)) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const elapsedMs = Date.now() - lastClientTestSentMs;
    if (lastClientTestSentMs !== 0 && elapsedMs < CLIENT_TEST_COOLDOWN_MS) {
      const waitSec = Math.ceil((CLIENT_TEST_COOLDOWN_MS - elapsedMs) / 1000);
      return jsonResponse(
        { error: `Tunggu ${waitSec} detik sebelum mengirim uji coba lagi.` },
        429
      );
    }
  }

  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!botToken || !chatId) {
    return jsonResponse({ error: "Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID" }, 500);
  }

  const record: TemperatureLogRecord | undefined = payload.record ?? (isTest
    ? {
        temperature: 33.5,
        humidity: 72,
        relay_status: true,
        alert_status: "PANAS",
        created_at: new Date().toISOString(),
      }
    : undefined);

  if (!record) {
    return jsonResponse({ status: "ignored", reason: "No record in payload" }, 200);
  }

  // Hanya kirim alert jika status PANAS (kecuali mode test)
  if (!isTest && String(record.alert_status).toUpperCase() !== "PANAS") {
    return jsonResponse({ status: "skipped_not_hot", alert_status: record.alert_status }, 200);
  }

  // Cek cooldown di database agar Telegram tidak kebanjiran pesan
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const envCooldown = Number(Deno.env.get("ALERT_COOLDOWN_SECONDS") ?? "180");
  const supabase = (!isTest && supabaseUrl && serviceRoleKey)
    ? createClient(supabaseUrl, serviceRoleKey)
    : null;
  let cooldownSec = envCooldown;

  if (supabase) {
    const { data: state } = await supabase
      .from("alert_cooldown")
      .select("last_sent_at, cooldown_seconds")
      .eq("id", 1)
      .maybeSingle();

    cooldownSec = state?.cooldown_seconds ?? envCooldown;
    if (state?.last_sent_at) {
      const elapsedSec = (Date.now() - new Date(state.last_sent_at).getTime()) / 1000;
      if (elapsedSec < cooldownSec) {
        return jsonResponse(
          {
            status: "skipped_cooldown",
            retry_after_seconds: Math.ceil(cooldownSec - elapsedSec),
          },
          200
        );
      }
    }
  }

  const thresholdLabel = Deno.env.get("ALERT_THRESHOLD_LABEL") ?? "35";
  const tempText = Number(record.temperature).toFixed(1);
  const humText = Number(record.humidity) > 0 ? `${Number(record.humidity).toFixed(0)}%` : "N/A";
  const fanText = record.relay_status ? "OTOMATIS MENYALA" : "MATI";
  const timeText = formatWIB(record.created_at);

  const message = [
    isTest ? "🧪 *UJI COBA NOTIFIKASI SMART TEMP*" : "⚠️ *PERINGATAN SUHU PANAS!*",
    `Suhu saat ini: *${tempText}°C* (Batas: ${thresholdLabel}°C)`,
    `Kelembapan: *${humText}*`,
    `Status Kipas: *${fanText}*`,
    `Waktu: ${timeText}`,
  ].join("\n");

  const tgResp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      parse_mode: "Markdown",
    }),
  });

  const tgResult = await tgResp.json();
  if (!tgResp.ok) {
    return jsonResponse({ status: "telegram_error", detail: tgResult }, 502);
  }

  if (isTest && !hasValidWebhookSecret) {
    lastClientTestSentMs = Date.now();
  }

  if (supabase) {
    await supabase
      .from("alert_cooldown")
      .upsert({ id: 1, last_sent_at: new Date().toISOString(), cooldown_seconds: cooldownSec });
  }

  return jsonResponse({ status: "sent", telegram_message_id: tgResult.result?.message_id }, 200);
});
