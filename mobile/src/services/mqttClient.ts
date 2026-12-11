import { connect, type MqttClient } from 'mqtt';
import {
  handleDemoBuzzer,
  handleDemoMode,
  handleDemoRelay,
  handleDemoThreshold,
} from './demoSimulator';
import { useIotStore } from '../store/useIotStore';
import type { ControlMode, FanState, SensorPayload } from '../types/iot';

const DEFAULT_BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';
const DEFAULT_TOPIC_PREFIX = 'smkn1boyolangu/kel1';

const brokerUrl = process.env.EXPO_PUBLIC_MQTT_BROKER_URL || DEFAULT_BROKER_URL;
const topicPrefix = (process.env.EXPO_PUBLIC_MQTT_TOPIC_PREFIX || DEFAULT_TOPIC_PREFIX).replace(
  /\/+$/,
  ''
);

export const MQTT_TOPICS = {
  status: `${topicPrefix}/status`,
  sensor: `${topicPrefix}/sensor`,
  controlMode: `${topicPrefix}/control/mode`,
  controlRelay: `${topicPrefix}/control/relay`,
  controlThreshold: `${topicPrefix}/control/threshold`,
  controlBuzzer: `${topicPrefix}/control/buzzer`,
} as const;

let client: MqttClient | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let pendingFanState: FanState | null = null;
let pingSentAt: number | null = null;
let connectStartedAt: number | null = null;

export function connectMqtt(): MqttClient {
  if (client) {
    return client;
  }

  const clientId = `smart-temp-app-${Math.random().toString(16).slice(2, 10)}`;
  connectStartedAt = Date.now();

  client = connect(brokerUrl, {
    clientId,
    clean: true,
    reconnectPeriod: 3000,
    connectTimeout: 10000,
    keepalive: 15,
  });

  client.on('connect', () => {
    const store = useIotStore.getState();
    store.setMqttConnected(true);
    if (connectStartedAt && !store.demoMode) {
      store.setMqttLatencyMs(Math.max(1, Date.now() - connectStartedAt));
      connectStartedAt = null;
    }

    client?.subscribe([MQTT_TOPICS.status, MQTT_TOPICS.sensor], { qos: 0 });
  });

  client.on('packetsend', (packet) => {
    if (packet.cmd === 'pingreq') {
      pingSentAt = Date.now();
    }
  });

  client.on('packetreceive', (packet) => {
    if (packet.cmd === 'pingresp' && pingSentAt) {
      const store = useIotStore.getState();
      if (!store.demoMode) {
        store.setMqttLatencyMs(Math.max(1, Date.now() - pingSentAt));
      }
      pingSentAt = null;
    }
  });

  client.on('reconnect', () => {
    if (!useIotStore.getState().demoMode) {
      useIotStore.getState().setMqttConnected(false);
    }
  });

  client.on('close', () => {
    if (!useIotStore.getState().demoMode) {
      useIotStore.getState().setMqttConnected(false);
    }
  });

  client.on('error', () => {
    if (!useIotStore.getState().demoMode) {
      useIotStore.getState().setMqttConnected(false);
    }
  });

  client.on('message', (topic, payloadBuffer) => {
    const raw = payloadBuffer.toString('utf8').trim();
    const store = useIotStore.getState();
    if (store.demoMode) return;

    if (topic === MQTT_TOPICS.status) {
      const normalized = raw.toLowerCase();
      if (normalized === 'online') {
        store.setDeviceStatus('online');
      } else if (normalized === 'offline') {
        store.setDeviceStatus('offline');
      }
      return;
    }

    if (topic === MQTT_TOPICS.sensor) {
      try {
        const parsed = JSON.parse(raw) as SensorPayload;
        if (pendingTimer && pendingFanState && parsed.kipas === pendingFanState) {
          clearTimeout(pendingTimer);
          pendingTimer = null;
          pendingFanState = null;
          store.setPendingFanCommand(false);
        }
        store.applySensorPayload(parsed);
      } catch {
        // Abaikan payload non-JSON
      }
    }
  });

  return client;
}

export function disconnectMqtt(): void {
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  pendingFanState = null;
  if (client) {
    client.end(true);
    client = null;
  }
  useIotStore.getState().setMqttConnected(false);
}

export function publishMode(mode: ControlMode): boolean {
  if (useIotStore.getState().demoMode) return handleDemoMode(mode);
  if (!client || !client.connected) return false;
  client.publish(MQTT_TOPICS.controlMode, mode, { qos: 0, retain: false });
  return true;
}

export function publishRelay(state: FanState): boolean {
  if (useIotStore.getState().demoMode) return handleDemoRelay(state);
  if (!client || !client.connected) return false;

  const store = useIotStore.getState();
  store.setPendingFanCommand(true);

  if (pendingTimer) clearTimeout(pendingTimer);
  pendingFanState = state;
  pendingTimer = setTimeout(() => {
    useIotStore.getState().setPendingFanCommand(false);
    pendingTimer = null;
    pendingFanState = null;
  }, 5000);

  client.publish(MQTT_TOPICS.controlRelay, state, { qos: 0, retain: false });
  return true;
}

export function publishQuickFanToggle(): { sent: boolean; nextState: FanState } {
  const store = useIotStore.getState();
  const nextState: FanState = store.kipas === 'ON' ? 'OFF' : 'ON';

  if (store.demoMode) {
    if (store.mode === 'AUTO') {
      handleDemoMode('MANUAL');
    }
    return { sent: handleDemoRelay(nextState), nextState };
  }

  if (!client || !client.connected) {
    return { sent: false, nextState };
  }

  if (store.mode === 'AUTO') {
    publishMode('MANUAL');
  }

  const sent = publishRelay(nextState);
  return { sent, nextState };
}

export function publishThreshold(value: number): boolean {
  if (useIotStore.getState().demoMode) return handleDemoThreshold(value);
  if (!client || !client.connected) return false;
  const clamped = Math.min(50, Math.max(15, value));
  client.publish(MQTT_TOPICS.controlThreshold, clamped.toFixed(1), {
    qos: 0,
    retain: false,
  });
  return true;
}

export function publishBuzzer(muted: boolean): boolean {
  if (useIotStore.getState().demoMode) return handleDemoBuzzer(muted);
  if (!client || !client.connected) return false;
  client.publish(MQTT_TOPICS.controlBuzzer, muted ? 'MUTE' : 'UNMUTE', {
    qos: 0,
    retain: false,
  });
  return true;
}
