import { setupPushNotifications } from './pushNotifications';
import { useIotStore } from '../store/useIotStore';
import type {
  AlertStatus,
  ChartDataPoint,
  ControlMode,
  FanState,
  MonitorTimeRange,
  SensorPayload,
  TemperatureLog,
} from '../types/iot';

interface SimState {
  suhu: number;
  targetSuhu: number;
  kelembapan: number;
  kipas: FanState;
  mode: ControlMode;
  threshold: number;
  buzzerMuted: boolean;
  pir: boolean;
  rssi: number;
  rssiTarget: number;
  latencyMs: number;
  latencyTarget: number;
  offline: boolean;
}

const sim: SimState = {
  suhu: 28.4,
  targetSuhu: 28.6,
  kelembapan: 64,
  kipas: 'OFF',
  mode: 'AUTO',
  threshold: 30.0,
  buzzerMuted: false,
  pir: true,
  rssi: -52,
  rssiTarget: -52,
  latencyMs: 24,
  latencyTarget: 24,
  offline: false,
};

let tickTimer: ReturnType<typeof setInterval> | null = null;
let ackTimer: ReturnType<typeof setTimeout> | null = null;

function computeStatus(suhu: number, threshold: number): AlertStatus {
  if (suhu >= threshold) return 'PANAS';
  if (suhu >= threshold - 2) return 'HANGAT';
  return 'NORMAL';
}

function applyAutoFanLogic() {
  if (sim.mode !== 'AUTO') return;
  if (!sim.pir) {
    sim.kipas = 'OFF';
    return;
  }
  if (sim.suhu >= sim.threshold) {
    sim.kipas = 'ON';
  } else if (sim.suhu <= sim.threshold - 1.5) {
    sim.kipas = 'OFF';
  }
}

function estimateLinkSpeed(rssi: number): number {
  if (rssi >= -60) return 72;
  if (rssi >= -75) return 54;
  return 24;
}

function buildPayload(): SensorPayload {
  applyAutoFanLogic();
  return {
    suhu: Number(sim.suhu.toFixed(1)),
    kelembapan: Number(sim.kelembapan.toFixed(0)),
    kipas: sim.kipas,
    mode: sim.mode,
    threshold: Number(sim.threshold.toFixed(1)),
    status: computeStatus(sim.suhu, sim.threshold),
    buzzer_muted: sim.buzzerMuted,
    sensor_ok: true,
    has_humidity: true,
    pir: sim.pir,
    rssi: Math.round(sim.rssi),
    link_speed: estimateLinkSpeed(sim.rssi),
    ssid: 'SMKN1_IoT_Lab',
    ip: '192.168.1.45',
    hw: {
      ds18b20: true,
      dht11: true,
      oled: true,
      lcd1602: true,
      relay: true,
      buzzer: true,
      leds: false,
      pir: true,
    },
  };
}

function emitSimPayload() {
  if (sim.offline) return;
  const store = useIotStore.getState();
  if (!store.demoMode) return;
  store.setMqttLatencyMs(Math.round(sim.latencyMs));
  store.applySensorPayload(buildPayload());
}

function buildSeedRealtimePoints(now: number): ChartDataPoint[] {
  const points: ChartDataPoint[] = [];
  const count = 18;
  for (let i = count; i >= 1; i--) {
    const ts = now - i * 45 * 1000;
    const wave = Math.sin(i * 0.55) * 1.4;
    const temp = Number((28.2 + wave).toFixed(1));
    const hum = Math.round(64 - wave * 2);
    const alertStatus = computeStatus(temp, sim.threshold);
    points.push({
      id: `demo-rt-${ts}`,
      timestamp: ts,
      temperature: temp,
      humidity: hum,
      fanOn: temp >= sim.threshold,
      alertStatus,
    });
  }
  return points;
}

export function startDemoMode(): void {
  const store = useIotStore.getState();
  sim.suhu = 28.4;
  sim.targetSuhu = 28.8;
  sim.kelembapan = 64;
  sim.kipas = 'OFF';
  sim.mode = 'AUTO';
  sim.threshold = 30.0;
  sim.buzzerMuted = false;
  sim.pir = true;
  sim.rssi = -52;
  sim.rssiTarget = -52;
  sim.latencyMs = 24;
  sim.latencyTarget = 24;
  sim.offline = false;

  store.setDemoMode(true);
  store.setMqttConnected(true);
  store.setMqttLatencyMs(sim.latencyMs);
  store.setDeviceStatus('online');
  void setupPushNotifications();
  store.seedRealtimeHistory(buildSeedRealtimePoints(Date.now()));
  store.applySensorPayload(buildPayload());

  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (!useIotStore.getState().demoMode || sim.offline) return;

    // Fluktuasi halus mendekati targetSuhu (dan pendinginan ringan saat kipas ON)
    const coolingBias = sim.kipas === 'ON' ? -0.12 : 0.05;
    const drift = (sim.targetSuhu - sim.suhu) * 0.22 + coolingBias;
    const jitter = (Math.random() - 0.5) * 0.3;
    sim.suhu = Math.min(55, Math.max(18, sim.suhu + drift + jitter));
    sim.kelembapan = Math.min(88, Math.max(42, sim.kelembapan + (Math.random() - 0.5) * 1.6));
    sim.rssi = Math.min(-35, Math.max(-88, sim.rssi + (sim.rssiTarget - sim.rssi) * 0.35 + (Math.random() - 0.5) * 3));
    sim.latencyMs = Math.min(180, Math.max(12, sim.latencyMs + (sim.latencyTarget - sim.latencyMs) * 0.35 + (Math.random() - 0.5) * 6));

    emitSimPayload();
  }, 2500);
}

export function stopDemoMode(): void {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  if (ackTimer) {
    clearTimeout(ackTimer);
    ackTimer = null;
  }
  const store = useIotStore.getState();
  store.setDemoMode(false);
  store.setPendingFanCommand(false);
  store.setDeviceStatus('connecting');
}

export function triggerDemoNormal(): void {
  sim.offline = false;
  sim.targetSuhu = 27.2;
  sim.suhu = 27.4;
  sim.kelembapan = 61;
  useIotStore.getState().setDeviceStatus('online');
  emitSimPayload();
}

export function triggerDemoHeatSpike(): void {
  sim.offline = false;
  // Naik bertahap +5°C melewati batas >30, >35, >40, >45, >50 untuk tes push notif
  const nextTemp =
    sim.suhu <= 30.2 ? 31.2 : Math.min(51.2, Math.floor((sim.suhu - 30.0001) / 5) * 5 + 36.2);
  sim.targetSuhu = nextTemp;
  sim.suhu = nextTemp;
  sim.kelembapan = Math.min(84, sim.kelembapan + 2);
  useIotStore.getState().setDeviceStatus('online');
  emitSimPayload();
}

export function triggerDemoPirToggle(): void {
  sim.offline = false;
  sim.pir = !sim.pir;
  useIotStore.getState().setDeviceStatus('online');
  emitSimPayload();
}

export function triggerDemoOfflineToggle(): void {
  sim.offline = !sim.offline;
  const store = useIotStore.getState();
  if (sim.offline) {
    store.setMqttLatencyMs(null);
    store.setDeviceStatus('offline');
  } else {
    store.setDeviceStatus('online');
    emitSimPayload();
  }
}

export type DemoWifiLevel = 'strong' | 'medium' | 'weak';

export function setDemoWifiSignal(level: DemoWifiLevel): void {
  sim.offline = false;
  if (level === 'strong') {
    sim.rssiTarget = -50;
    sim.rssi = -50;
    sim.latencyTarget = 22;
    sim.latencyMs = 22;
  } else if (level === 'medium') {
    sim.rssiTarget = -68;
    sim.rssi = -68;
    sim.latencyTarget = 52;
    sim.latencyMs = 52;
  } else {
    sim.rssiTarget = -82;
    sim.rssi = -82;
    sim.latencyTarget = 118;
    sim.latencyMs = 118;
  }
  useIotStore.getState().setDeviceStatus('online');
  emitSimPayload();
}

function scheduleAck(fn: () => void) {
  if (ackTimer) clearTimeout(ackTimer);
  ackTimer = setTimeout(() => {
    fn();
    ackTimer = null;
  }, 400);
}

export function handleDemoMode(mode: ControlMode): boolean {
  if (sim.offline) return false;
  scheduleAck(() => {
    sim.mode = mode;
    emitSimPayload();
  });
  return true;
}

export function handleDemoRelay(state: FanState): boolean {
  if (sim.offline) return false;
  useIotStore.getState().setPendingFanCommand(true);
  scheduleAck(() => {
    sim.kipas = state;
    useIotStore.getState().setPendingFanCommand(false);
    emitSimPayload();
  });
  return true;
}

export function handleDemoThreshold(value: number): boolean {
  if (sim.offline) return false;
  const clamped = Math.min(50, Math.max(15, value));
  scheduleAck(() => {
    sim.threshold = Number(clamped.toFixed(1));
    emitSimPayload();
  });
  return true;
}

export function handleDemoBuzzer(muted: boolean): boolean {
  if (sim.offline) return false;
  scheduleAck(() => {
    sim.buzzerMuted = muted;
    emitSimPayload();
  });
  return true;
}

export function getDemoMonitorSeries(range: MonitorTimeRange): ChartDataPoint[] {
  const now = Date.now();
  const totalMs =
    range === '15m'
      ? 15 * 60 * 1000
      : range === '1h'
        ? 60 * 60 * 1000
        : range === '24h'
          ? 24 * 60 * 60 * 1000
          : 7 * 24 * 60 * 60 * 1000;

  const count = 28;
  const stepMs = totalMs / (count - 1);
  const points: ChartDataPoint[] = [];

  for (let i = 0; i < count; i++) {
    const ts = now - totalMs + i * stepMs;
    const wave = Math.sin(i * 0.45) * 2.6 + Math.cos(i * 0.22) * 1.1;
    const temp = Number((28.8 + wave).toFixed(1));
    const hum = Math.round(65 - wave * 1.8);
    const alertStatus = computeStatus(temp, sim.threshold);
    points.push({
      id: `demo-${range}-${i}`,
      timestamp: ts,
      temperature: temp,
      humidity: hum,
      fanOn: temp >= sim.threshold,
      alertStatus,
    });
  }
  return points;
}

export function getDemoHistoryLogs(): TemperatureLog[] {
  const now = Date.now();
  const logs: TemperatureLog[] = [];
  for (let i = 0; i < 45; i++) {
    const ts = now - i * 35 * 60 * 1000;
    const wave = Math.sin(i * 0.5) * 3.1;
    const temp = Number((28.7 + wave).toFixed(1));
    const hum = Math.round(64 - wave * 1.7);
    const alertStatus = computeStatus(temp, sim.threshold);
    logs.push({
      id: 1000 - i,
      created_at: new Date(ts).toISOString(),
      temperature: temp,
      humidity: hum,
      relay_status: temp >= sim.threshold,
      alert_status: alertStatus,
    });
  }
  return logs;
}
