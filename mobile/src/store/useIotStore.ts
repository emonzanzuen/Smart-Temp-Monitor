import { create } from 'zustand';
import { sendLocalPushNotification } from '../services/pushNotifications';
import { usePreferencesStore, type NotifPreferences } from './usePreferencesStore';
import type {
  AlertStatus,
  ChartDataPoint,
  ControlMode,
  DeviceConnectionStatus,
  FanState,
  HardwareFlags,
  InAppNotification,
  NotificationSeverity,
  PirActivityItem,
  SensorPayload,
} from '../types/iot';

interface IotState {
  // Sensor & aktuator realtime (kontrak MQTT <prefix>/sensor)
  suhu: number;
  kelembapan: number;
  kipas: FanState;
  mode: ControlMode;
  threshold: number;
  status: AlertStatus;
  buzzerMuted: boolean;
  sensorOk: boolean;
  hasHumidity: boolean;
  pir: boolean;
  hw: HardwareFlags;

  // Status koneksi, Wi-Fi & sinkronisasi
  connectionStatus: DeviceConnectionStatus;
  mqttConnected: boolean;
  mqttLatencyMs: number | null;
  wifiRssi: number | null;
  wifiLinkSpeedMbps: number | null;
  wifiSsid: string;
  wifiIp: string;
  demoMode: boolean;
  presentationMode: boolean;
  hasReceivedSensorData: boolean;
  lastUpdated: number | null;
  pendingFanCommand: boolean;

  // Log PIR, Riwayat Realtime Grafik & Notifikasi In-App
  lastPirDetectedAt: number | null;
  pirLog: PirActivityItem[];
  realtimeHistory: ChartDataPoint[];
  lastAlertMilestone: number | null;
  notifications: InAppNotification[];

  // Actions
  applySensorPayload: (payload: SensorPayload) => void;
  setDeviceStatus: (status: DeviceConnectionStatus) => void;
  setMqttConnected: (connected: boolean) => void;
  setMqttLatencyMs: (latencyMs: number | null) => void;
  setDemoMode: (enabled: boolean) => void;
  togglePresentationMode: () => void;
  seedRealtimeHistory: (points: ChartDataPoint[]) => void;
  setPendingFanCommand: (pending: boolean) => void;
  addNotification: (
    severity: NotificationSeverity,
    title: string,
    message: string,
    sendPush?: boolean
  ) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

function getTempAlertMilestone(temp: number): number | null {
  if (temp <= 30) return null;
  return 30 + Math.floor((temp - 30.0001) / 5) * 5;
}

const initialNotifications: InAppNotification[] = [
  {
    id: 'welcome-init',
    severity: 'info',
    title: 'Smart Temp Monitor Siap',
    message: 'Menghubungkan ke broker MQTT EMQX untuk menerima data suhu ruangan realtime.',
    timestamp: Date.now(),
    read: false,
  },
];

export const useIotStore = create<IotState>((set, get) => ({
  suhu: 27.5,
  kelembapan: 62,
  kipas: 'OFF',
  mode: 'AUTO',
  threshold: 30.0,
  status: 'NORMAL',
  buzzerMuted: false,
  sensorOk: true,
  hasHumidity: true,
  pir: false,
  hw: {
    ds18b20: true,
    dht11: true,
    oled: true,
    lcd1602: true,
    relay: true,
    buzzer: false,
    leds: false,
    pir: true,
  },

  connectionStatus: 'connecting',
  mqttConnected: false,
  mqttLatencyMs: null,
  wifiRssi: null,
  wifiLinkSpeedMbps: null,
  wifiSsid: 'SMKN1_IoT_Lab',
  wifiIp: '192.168.1.45',
  demoMode: false,
  presentationMode: false,
  hasReceivedSensorData: false,
  lastUpdated: null,
  pendingFanCommand: false,

  lastPirDetectedAt: null,
  pirLog: [],
  realtimeHistory: [],
  lastAlertMilestone: null,
  notifications: initialNotifications,

  applySensorPayload: (payload) => {
    const prev = get();
    const now = Date.now();
    const nextNotifications = [...prev.notifications];
    let nextPirLog = prev.pirLog;
    let nextLastPir = prev.lastPirDetectedAt;

    const nextSuhu = typeof payload.suhu === 'number' ? payload.suhu : prev.suhu;
    const nextHum = typeof payload.kelembapan === 'number' ? payload.kelembapan : prev.kelembapan;
    const nextFan: FanState = payload.kipas === 'ON' ? 'ON' : 'OFF';
    const nextMode: ControlMode = payload.mode === 'MANUAL' ? 'MANUAL' : 'AUTO';
    const nextStatus: AlertStatus = payload.status ?? prev.status;
    const nextSensorOk = payload.sensor_ok !== undefined ? Boolean(payload.sensor_ok) : true;
    const notifPrefs = usePreferencesStore.getState().notifPrefs;
    const pushQueue: { title: string; message: string }[] = [];

    const recordAlert = (
      id: string,
      severity: NotificationSeverity,
      title: string,
      message: string,
      category: keyof NotifPreferences
    ) => {
      nextNotifications.unshift({
        id,
        severity,
        title,
        message,
        timestamp: now,
        read: false,
      });
      if (notifPrefs[category]) {
        pushQueue.push({ title, message });
      }
    };

    // Catat log & notifikasi PIR saat terjadi transisi gerakan terdeteksi
    if (payload.pir && (!prev.pir || !prev.hasReceivedSensorData)) {
      nextLastPir = now;
      nextPirLog = [
        { id: `pir-${now}`, detected: true, timestamp: now },
        ...prev.pirLog,
      ].slice(0, 10);

      if (prev.hasReceivedSensorData) {
        recordAlert(
          `pir-alert-${now}`,
          'warning',
          'Ada Orang Terdeteksi',
          'Sensor PIR AM312 mendeteksi keberadaan orang di ruangan.',
          'pir'
        );
      }
    }

    // Notifikasi bertingkat setiap melewati >30°C, >35°C, >40°C, dst. (+5°C)
    const currentMilestone = getTempAlertMilestone(nextSuhu);
    let nextAlertMilestone = prev.lastAlertMilestone;

    if (
      currentMilestone !== null &&
      (prev.lastAlertMilestone === null || currentMilestone > prev.lastAlertMilestone)
    ) {
      recordAlert(
        `heat-${currentMilestone}-${now}`,
        'critical',
        `Suhu Di Atas ${currentMilestone}°C!`,
        `Suhu ruangan mencapai ${nextSuhu.toFixed(1)}°C • Kipas ${nextFan} (${nextMode}).`,
        'tempStep'
      );
      nextAlertMilestone = currentMilestone;
    } else if (nextSuhu <= 29.5) {
      nextAlertMilestone = null;
    } else if (
      currentMilestone !== null &&
      prev.lastAlertMilestone !== null &&
      nextSuhu <= prev.lastAlertMilestone - 1
    ) {
      nextAlertMilestone = currentMilestone;
    }

    // Notifikasi perubahan kipas ON / OFF
    if (prev.hasReceivedSensorData && nextFan !== prev.kipas) {
      recordAlert(
        `fan-${now}`,
        'info',
        `Kipas ${nextFan === 'ON' ? 'Menyala' : 'Mati'}`,
        `Status kipas berubah ke ${nextFan} (Mode ${nextMode}).`,
        'fan'
      );
    }

    // Notifikasi perubahan mode operasi AUTO / MANUAL
    if (prev.hasReceivedSensorData && nextMode !== prev.mode) {
      recordAlert(
        `mode-${now}`,
        'info',
        `Mode ${nextMode} Aktif`,
        nextMode === 'AUTO'
          ? 'Kipas kembali mengikuti otomatisasi batas suhu.'
          : 'Kipas kini dikendalikan secara manual.',
        'mode'
      );
    }

    // Notifikasi jika sensor suhu bermasalah
    if (prev.hasReceivedSensorData && !nextSensorOk && prev.sensorOk) {
      recordAlert(
        `sensor-err-${now}`,
        'warning',
        'Sensor Suhu Bermasalah',
        'Pembacaan sensor DS18B20/DHT11 gagal. Periksa sambungan kabel.',
        'device'
      );
    }

    for (const item of pushQueue) {
      void sendLocalPushNotification(item.title, item.message);
    }

    const cutoff15m = now - 15 * 60 * 1000;
    const nextRealtimeHistory: ChartDataPoint[] = [
      ...prev.realtimeHistory.filter((pt) => pt.timestamp >= cutoff15m),
      {
        id: `rt-${now}`,
        timestamp: now,
        temperature: nextSuhu,
        humidity: nextHum,
        fanOn: nextFan === 'ON',
        alertStatus: nextStatus,
      },
    ].slice(-90);

    set({
      suhu: nextSuhu,
      kelembapan: nextHum,
      kipas: nextFan,
      mode: nextMode,
      threshold: typeof payload.threshold === 'number' ? payload.threshold : prev.threshold,
      status: nextStatus,
      buzzerMuted: Boolean(payload.buzzer_muted),
      sensorOk: nextSensorOk,
      hasHumidity: payload.has_humidity !== undefined ? Boolean(payload.has_humidity) : true,
      pir: Boolean(payload.pir),
      wifiRssi: typeof payload.rssi === 'number' ? payload.rssi : prev.wifiRssi,
      wifiLinkSpeedMbps:
        typeof payload.link_speed === 'number' ? payload.link_speed : prev.wifiLinkSpeedMbps,
      wifiSsid: typeof payload.ssid === 'string' && payload.ssid.trim() ? payload.ssid : prev.wifiSsid,
      wifiIp: typeof payload.ip === 'string' && payload.ip.trim() ? payload.ip : prev.wifiIp,
      hw: payload.hw ? { ...prev.hw, ...payload.hw } : prev.hw,
      connectionStatus: 'online',
      hasReceivedSensorData: true,
      lastUpdated: now,
      lastPirDetectedAt: nextLastPir,
      pirLog: nextPirLog,
      realtimeHistory: nextRealtimeHistory,
      lastAlertMilestone: nextAlertMilestone,
      notifications: nextNotifications.slice(0, 30),
    });
  },

  setDeviceStatus: (status) => {
    const prev = get();
    const now = Date.now();
    const nextNotifications = [...prev.notifications];

    if (prev.connectionStatus !== status && status !== 'connecting') {
      const title =
        status === 'offline' ? 'Perangkat NodeMCU Offline' : 'Perangkat NodeMCU Online';
      const message =
        status === 'offline'
          ? 'Koneksi dengan NodeMCU terputus. Periksa Wi-Fi atau daya perangkat.'
          : 'NodeMCU kembali terhubung dan mengirim data suhu.';
      nextNotifications.unshift({
        id: `dev-${now}`,
        severity: status === 'offline' ? 'warning' : 'info',
        title,
        message,
        timestamp: now,
        read: false,
      });
      if (usePreferencesStore.getState().notifPrefs.device) {
        void sendLocalPushNotification(title, message);
      }
    }

    set({
      connectionStatus: status,
      notifications: nextNotifications.slice(0, 30),
    });
  },

  setMqttConnected: (connected) =>
    set((state) => ({
      mqttConnected: connected,
      mqttLatencyMs: connected ? state.mqttLatencyMs : null,
    })),

  setMqttLatencyMs: (latencyMs) => set({ mqttLatencyMs: latencyMs }),

  setDemoMode: (enabled) => set({ demoMode: enabled }),

  togglePresentationMode: () =>
    set((state) => ({ presentationMode: !state.presentationMode })),

  seedRealtimeHistory: (points) => set({ realtimeHistory: points }),

  setPendingFanCommand: (pending) => set({ pendingFanCommand: pending }),

  addNotification: (severity, title, message, sendPush = true) => {
    set((state) => ({
      notifications: [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          severity,
          title,
          message,
          timestamp: Date.now(),
          read: false,
        },
        ...state.notifications,
      ].slice(0, 30),
    }));
    if (sendPush) {
      if (usePreferencesStore.getState().notifPrefs.device) {
        void sendLocalPushNotification(title, message);
      }
    }
  },

  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearNotifications: () => set({ notifications: [] }),
}));
