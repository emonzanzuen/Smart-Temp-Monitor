export type ControlMode = 'AUTO' | 'MANUAL';
export type AlertStatus = 'NORMAL' | 'HANGAT' | 'PANAS';
export type FanState = 'ON' | 'OFF';
export type DeviceConnectionStatus = 'online' | 'offline' | 'connecting';
export type NotificationSeverity = 'info' | 'warning' | 'critical';

export interface HardwareFlags {
  ds18b20: boolean;
  dht11: boolean;
  oled: boolean;
  lcd1602: boolean;
  relay: boolean;
  buzzer: boolean;
  leds: boolean;
  pir: boolean;
}

export interface SensorPayload {
  suhu: number;
  kelembapan: number;
  kipas: FanState;
  mode: ControlMode;
  threshold: number;
  status: AlertStatus;
  buzzer_muted: boolean;
  sensor_ok: boolean;
  has_humidity: boolean;
  pir: boolean;
  rssi?: number;
  link_speed?: number;
  ssid?: string;
  ip?: string;
  hw?: HardwareFlags;
}

export interface TemperatureLog {
  id: number;
  created_at: string;
  temperature: number;
  humidity: number;
  relay_status: boolean;
  alert_status: AlertStatus;
}

export interface PirActivityItem {
  id: string;
  detected: boolean;
  timestamp: number;
}

export interface ChartDataPoint {
  id: string;
  timestamp: number;
  temperature: number;
  humidity: number;
  fanOn: boolean;
  alertStatus: AlertStatus;
}

export type MonitorTimeRange = '15m' | '1h' | '24h' | '7d';

export interface InAppNotification {
  id: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
}
