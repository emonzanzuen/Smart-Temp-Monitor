import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { inferRoomIcon, type RoomIconKey } from '../components/ui/RoomIcon';

const STORAGE_KEY = 'smart_temp_monitor_prefs_v1';

export interface NotifPreferences {
  tempStep: boolean;
  fan: boolean;
  mode: boolean;
  pir: boolean;
  device: boolean;
}

interface PersistedPrefs {
  roomName: string;
  roomIcon: RoomIconKey;
  notifPrefs: NotifPreferences;
}

interface PreferencesState extends PersistedPrefs {
  hydrated: boolean;
  hydratePreferences: () => Promise<void>;
  setRoomName: (name: string, icon?: RoomIconKey) => void;
  toggleNotifPref: (key: keyof NotifPreferences) => void;
}

const DEFAULT_PREFS: PersistedPrefs = {
  roomName: 'Smart Temp Monitor',
  roomIcon: 'thermometer',
  notifPrefs: {
    tempStep: true,
    fan: true,
    mode: true,
    pir: true,
    device: true,
  },
};

function persistPrefs(next: PersistedPrefs) {
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  ...DEFAULT_PREFS,
  hydrated: false,

  hydratePreferences: async () => {
    if (get().hydrated) return;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
        const resolvedName =
          typeof parsed.roomName === 'string' && parsed.roomName.trim()
            ? parsed.roomName.trim()
            : DEFAULT_PREFS.roomName;
        const resolvedIcon: RoomIconKey =
          parsed.roomIcon === 'monitor' ||
          parsed.roomIcon === 'server' ||
          parsed.roomIcon === 'book' ||
          parsed.roomIcon === 'thermometer'
            ? parsed.roomIcon
            : inferRoomIcon(resolvedName);
        set({
          roomName: resolvedName,
          roomIcon: resolvedIcon,
          notifPrefs: {
            ...DEFAULT_PREFS.notifPrefs,
            ...(parsed.notifPrefs ?? {}),
          },
          hydrated: true,
        });
        return;
      }
    } catch {
      // Gunakan default jika storage gagal dibaca
    }
    set({ hydrated: true });
  },

  setRoomName: (name, icon) => {
    const cleaned = name.trim() || DEFAULT_PREFS.roomName;
    const resolvedIcon = icon ?? inferRoomIcon(cleaned);
    const next: PersistedPrefs = {
      roomName: cleaned,
      roomIcon: resolvedIcon,
      notifPrefs: get().notifPrefs,
    };
    set({ roomName: cleaned, roomIcon: resolvedIcon });
    persistPrefs(next);
  },

  toggleNotifPref: (key) => {
    const prev = get();
    const nextNotifPrefs: NotifPreferences = {
      ...prev.notifPrefs,
      [key]: !prev.notifPrefs[key],
    };
    set({ notifPrefs: nextNotifPrefs });
    persistPrefs({
      roomName: prev.roomName,
      roomIcon: prev.roomIcon,
      notifPrefs: nextNotifPrefs,
    });
  },
}));
