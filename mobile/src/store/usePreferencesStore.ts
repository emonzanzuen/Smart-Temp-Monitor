import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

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
  notifPrefs: NotifPreferences;
}

interface PreferencesState extends PersistedPrefs {
  hydrated: boolean;
  hydratePreferences: () => Promise<void>;
  setRoomName: (name: string) => void;
  toggleNotifPref: (key: keyof NotifPreferences) => void;
}

const DEFAULT_PREFS: PersistedPrefs = {
  roomName: 'Smart Temp Monitor',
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
        set({
          roomName:
            typeof parsed.roomName === 'string' && parsed.roomName.trim()
              ? parsed.roomName.trim()
              : DEFAULT_PREFS.roomName,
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

  setRoomName: (name) => {
    const cleaned = name.trim() || DEFAULT_PREFS.roomName;
    const next: PersistedPrefs = {
      roomName: cleaned,
      notifPrefs: get().notifPrefs,
    };
    set({ roomName: cleaned });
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
      notifPrefs: nextNotifPrefs,
    });
  },
}));
