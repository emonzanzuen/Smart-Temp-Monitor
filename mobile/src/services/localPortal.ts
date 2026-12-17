import { useIotStore } from '../store/useIotStore';

export const LOCAL_PORTAL_BASE_URL = 'http://192.168.4.1';
export const LOCAL_AP_SSID = 'SmartTemp-Local';
export const LOCAL_AP_PASSWORD = 'smarttemp123';

const DEFAULT_TIMEOUT_MS = 5000;
const SCAN_TIMEOUT_MS = 6500;

export interface LocalPortalStatus {
  suhu: number;
  kelembapan: number;
  sensor_ok: boolean;
  has_humidity: boolean;
  kipas: 'ON' | 'OFF';
  mode: 'AUTO' | 'MANUAL';
  threshold: number;
  status: string;
  buzzer_muted: boolean;
  wifi_connected: boolean;
  sta_ip: string;
  active_ssid: string;
  ap_active: boolean;
  ap_ip: string;
}

export interface ScannedWifiNetwork {
  ssid: string;
  rssi: number;
  secure: boolean;
}

export interface LocalPortalActionResult {
  ok: boolean;
  message: string;
}

const DEMO_NETWORKS: ScannedWifiNetwork[] = [
  { ssid: 'SMKN1_IoT_Lab', rssi: -51, secure: true },
  { ssid: 'Internet Rakyat 01', rssi: -64, secure: true },
  { ssid: 'Hotspot_HP_2.4G', rssi: -70, secure: true },
  { ssid: 'WiFi_Tamu_Open', rssi: -78, secure: false },
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildFriendlyNetworkError(err: unknown): string {
  if (err instanceof Error && err.name === 'AbortError') {
    return `Waktu habis menghubungi ${LOCAL_PORTAL_BASE_URL}. Pastikan Wi-Fi HP tersambung ke "${LOCAL_AP_SSID}" (atau buka portal di browser).`;
  }
  return `Tidak dapat menjangkau ${LOCAL_PORTAL_BASE_URL}. Sambungkan Wi-Fi HP ke "${LOCAL_AP_SSID}" (sandi: ${LOCAL_AP_PASSWORD}), atau gunakan tombol "Buka di Browser" jika diblokir CORS/HTTPS.`;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function probeLocalPortal(): Promise<{
  connected: boolean;
  status?: LocalPortalStatus;
  error?: string;
}> {
  const store = useIotStore.getState();
  if (store.demoMode) {
    await delay(350);
    return {
      connected: true,
      status: {
        suhu: store.suhu,
        kelembapan: store.kelembapan,
        sensor_ok: store.sensorOk,
        has_humidity: store.hasHumidity,
        kipas: store.kipas,
        mode: store.mode,
        threshold: store.threshold,
        status: store.status,
        buzzer_muted: store.buzzerMuted,
        wifi_connected: store.connectionStatus === 'online',
        sta_ip: store.connectionStatus === 'online' ? store.wifiIp : 'OFFLINE',
        active_ssid: store.wifiSsid,
        ap_active: true,
        ap_ip: '192.168.4.1',
      },
    };
  }

  try {
    const response = await fetchWithTimeout(`${LOCAL_PORTAL_BASE_URL}/api/status`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      return {
        connected: false,
        error: `Portal lokal mengembalikan HTTP ${response.status}.`,
      };
    }

    const data = (await response.json()) as LocalPortalStatus;
    return { connected: true, status: data };
  } catch (err) {
    return {
      connected: false,
      error: buildFriendlyNetworkError(err),
    };
  }
}

export async function scanLocalWifi(): Promise<{
  ok: boolean;
  networks: ScannedWifiNetwork[];
  error?: string;
}> {
  if (useIotStore.getState().demoMode) {
    await delay(550);
    return { ok: true, networks: DEMO_NETWORKS };
  }

  try {
    const response = await fetchWithTimeout(
      `${LOCAL_PORTAL_BASE_URL}/api/scan`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      },
      SCAN_TIMEOUT_MS
    );

    if (!response.ok) {
      return {
        ok: false,
        networks: [],
        error: `Gagal memindai Wi-Fi (HTTP ${response.status}).`,
      };
    }

    const data = (await response.json()) as { networks?: ScannedWifiNetwork[] };
    const list = Array.isArray(data.networks) ? data.networks : [];
    return { ok: true, networks: list };
  } catch (err) {
    return {
      ok: false,
      networks: [],
      error: buildFriendlyNetworkError(err),
    };
  }
}

export async function saveLocalWifi(
  ssid: string,
  password: string
): Promise<LocalPortalActionResult> {
  const cleanSsid = ssid.trim();
  if (cleanSsid.length < 1 || cleanSsid.length > 32) {
    return { ok: false, message: 'Nama SSID Wi-Fi wajib diisi (1–32 karakter).' };
  }
  if (password.length > 0 && (password.length < 8 || password.length > 64)) {
    return {
      ok: false,
      message: 'Password Wi-Fi harus kosong (Open Wi-Fi) atau 8–64 karakter.',
    };
  }

  if (useIotStore.getState().demoMode) {
    await delay(600);
    return {
      ok: true,
      message: `Simulasi: Wi-Fi "${cleanSsid}" disimpan, mencoba menghubungkan...`,
    };
  }

  try {
    const response = await fetchWithTimeout(`${LOCAL_PORTAL_BASE_URL}/api/wifi`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ ssid: cleanSsid, password }),
    });

    const data = (await response.json().catch(() => null)) as LocalPortalActionResult | null;
    if (!response.ok) {
      return {
        ok: false,
        message: data?.message || `Gagal menyimpan Wi-Fi (HTTP ${response.status}).`,
      };
    }

    return {
      ok: data?.ok ?? true,
      message: data?.message || 'Wi-Fi disimpan, mencoba menghubungkan...',
    };
  } catch (err) {
    return {
      ok: false,
      message: buildFriendlyNetworkError(err),
    };
  }
}

export async function resetLocalWifi(): Promise<LocalPortalActionResult> {
  if (useIotStore.getState().demoMode) {
    await delay(500);
    return {
      ok: true,
      message: 'Simulasi: Kembali ke Wi-Fi default (secrets.h).',
    };
  }

  try {
    const response = await fetchWithTimeout(`${LOCAL_PORTAL_BASE_URL}/api/wifi/reset`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });

    const data = (await response.json().catch(() => null)) as LocalPortalActionResult | null;
    if (!response.ok) {
      return {
        ok: false,
        message: data?.message || `Gagal mereset Wi-Fi (HTTP ${response.status}).`,
      };
    }

    return {
      ok: data?.ok ?? true,
      message: data?.message || 'Kembali ke Wi-Fi default (secrets.h).',
    };
  } catch (err) {
    return {
      ok: false,
      message: buildFriendlyNetworkError(err),
    };
  }
}
