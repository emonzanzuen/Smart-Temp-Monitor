import { useIotStore } from '../store/useIotStore';

export interface TelegramTestResult {
  ok: boolean;
  message: string;
}

export function isTelegramConfigured(): boolean {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(
    url &&
      key &&
      !url.includes('your-project-ref') &&
      !key.includes('your-supabase-anon-key')
  );
}

export async function sendTelegramTestAlert(): Promise<TelegramTestResult> {
  const store = useIotStore.getState();

  if (store.demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 550));
    return {
      ok: true,
      message: `Simulasi terkirim ke Bot Telegram (Suhu ${store.suhu.toFixed(1)}°C • Kipas ${store.kipas}).`,
    };
  }

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (
    !url ||
    !key ||
    url.includes('your-project-ref') ||
    key.includes('your-supabase-anon-key')
  ) {
    return {
      ok: false,
      message: 'Atur EXPO_PUBLIC_SUPABASE_URL & ANON_KEY di mobile/.env terlebih dahulu.',
    };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      apikey: key,
    };
    if (!key.startsWith('sb_publishable_')) {
      headers.Authorization = `Bearer ${key}`;
    }

    const response = await fetch(`${url}/functions/v1/telegram-alert`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        test: true,
        record: {
          temperature: Number(store.suhu.toFixed(1)),
          humidity: Math.round(store.kelembapan),
          relay_status: store.kipas === 'ON',
          alert_status: store.status,
          created_at: new Date().toISOString(),
        },
      }),
    });

    if (!response.ok) {
      const raw = (await response.text()).trim();
      let message = raw || `Edge Function mengembalikan HTTP ${response.status}.`;
      try {
        const parsed = JSON.parse(raw) as { error?: string; message?: string };
        if (parsed.error) message = parsed.error;
        else if (parsed.message) message = parsed.message;
      } catch {
        // Gunakan teks mentah jika respons bukan JSON
      }
      return {
        ok: false,
        message,
      };
    }

    return {
      ok: true,
      message: 'Pesan uji berhasil dikirim ke Bot Telegram!',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Gagal menghubungi Supabase Edge Function telegram-alert.',
    };
  }
}
