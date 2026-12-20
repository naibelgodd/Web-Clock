const SETTINGS_KEY = 'relax-clock:settings:v1';
const PROFILE_KEY = 'relax-clock:profile:v1';
const DB_NAME = 'relax-clock-db';
const DB_VERSION = 1;

export const DEFAULT_SETTINGS = {
  theme: 'dark', uiScale: 100, accentColor: '#b7c8bb', glassEnabled: true,
  clock: {
    style: 'digital', greeting: '', color: '#f3f0e9', opacity: 100, size: 100, weight: 300,
    font: 'Manrope', letterSpacing: 0, shadowStrength: 20, timeFormat: 24,
    timezone: 'local', locale: 'vi-VN', showSeconds: true, showDate: true,
    showWeekday: true, showMonth: true, showYear: true, showAmPm: true, datePattern: 'long', position: 'center',
    separator: ':', message: '', minuteEffect: true, hourChime: false,
    motionEnabled: true, reducedMotion: false, effectIntensity: 40, effectDuration: 350
  },
  background: {
    id: 'forest', brightness: 100, contrast: 100, saturation: 100, blur: 0,
    overlay: 30, motion: 20, parallax: false, weather: false, auto: false,
    nightId: 'starry', favorites: []
  },
  audio: { master: 48, remember: false, lastMix: {}, presets: [] },
  music: { volume: 55, compact: true, playlists: [], shuffle: false, repeat: 'off' },
  timer: { defaultSound: 'soft-bell', wakeLock: false, alarms: [], focus: 25, shortBreak: 5, longBreak: 15, sessionsBeforeLong: 4, autoStartBreaks: false },
  alarm: { volume: 70, notifications: false }
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }

function mergeDeep(base, incoming) {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return clone(base);
  const output = { ...base };
  for (const [key, value] of Object.entries(incoming)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && base[key] && typeof base[key] === 'object' && !Array.isArray(base[key])) {
      output[key] = mergeDeep(base[key], value);
    } else if (key in base) {
      output[key] = value;
    }
  }
  return output;
}

export class StorageManager {
  constructor() {
    this.db = null;
    this.available = typeof indexedDB !== 'undefined';
  }

  async init() {
    if (!this.available) return false;
    try {
      this.db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return true;
    } catch (error) {
      console.warn('IndexedDB unavailable; custom uploads will not persist.', error);
      this.available = false;
      return false;
    }
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? mergeDeep(DEFAULT_SETTINGS, JSON.parse(raw)) : clone(DEFAULT_SETTINGS);
    } catch (error) {
      console.warn('Settings were corrupt; restoring defaults.', error);
      try { localStorage.removeItem(SETTINGS_KEY); } catch { /* storage may be disabled */ }
      return clone(DEFAULT_SETTINGS);
    }
  }

  saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return true;
    } catch (error) {
      console.warn('Could not save settings.', error);
      return false;
    }
  }

  loadProfile() {
    try {
      const value = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
      if (!value || typeof value !== 'object') return { name: 'Guest', avatar: 'initial', welcomeSeen: false };
      return {
        name: typeof value.name === 'string' && value.name.trim() ? value.name.trim().slice(0, 32) : 'Guest',
        avatar: typeof value.avatar === 'string' ? value.avatar : 'initial',
        welcomeSeen: Boolean(value.welcomeSeen)
      };
    } catch {
      return { name: 'Guest', avatar: 'initial', welcomeSeen: false };
    }
  }

  saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      return true;
    } catch { return false; }
  }

  async putAsset(asset) {
    if (!this.db) throw new Error('Trình duyệt này không hỗ trợ lưu tệp cục bộ.');
    return this.#request('readwrite', store => store.put(asset));
  }

  async getAsset(id) {
    if (!this.db) return null;
    return this.#request('readonly', store => store.get(id));
  }

  async getAssets(type) {
    if (!this.db) return [];
    const all = await this.#request('readonly', store => store.getAll());
    return type ? all.filter(asset => asset.type === type) : all;
  }

  async deleteAsset(id) {
    if (!this.db) return;
    return this.#request('readwrite', store => store.delete(id));
  }

  async clearAssets() {
    if (!this.db) return;
    return this.#request('readwrite', store => store.clear());
  }

  #request(mode, operation) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction('assets', mode);
      const request = operation(transaction.objectStore('assets'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      transaction.onabort = () => reject(transaction.error || new Error('Giao dịch lưu trữ đã bị hủy'));
    });
  }

  async clearAll() {
    try { localStorage.removeItem(SETTINGS_KEY); localStorage.removeItem(PROFILE_KEY); } catch { /* ignored */ }
    await this.clearAssets();
  }

  async estimate() {
    if (navigator.storage?.estimate) {
      try {
        const { usage = 0, quota = 0 } = await navigator.storage.estimate();
        return { usage, quota };
      } catch { /* fallback */ }
    }
    let usage = 0;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        usage += (key?.length || 0) * 2 + (localStorage.getItem(key)?.length || 0) * 2;
      }
    } catch { /* ignored */ }
    return { usage, quota: 0 };
  }

  async exportBundle(settings, profile) {
    const assets = await this.getAssets();
    const serialAssets = [];
    for (const asset of assets) {
      const dataUrl = await blobToDataURL(asset.blob);
      serialAssets.push({ id: asset.id, type: asset.type, name: asset.name, mime: asset.mime, dataUrl });
    }
    return {
      format: 'relax-clock-backup', version: 1, exportedAt: new Date().toISOString(),
      settings, profile, assets: serialAssets
    };
  }

  async importBundle(bundle) {
    if (!bundle || bundle.format !== 'relax-clock-backup' || !bundle.settings || !bundle.profile) {
      throw new Error('Tệp này không phải bản sao lưu Relax Clock hợp lệ.');
    }
    const settings = mergeDeep(DEFAULT_SETTINGS, bundle.settings);
    const profile = {
      name: String(bundle.profile.name || 'Guest').slice(0, 32),
      avatar: String(bundle.profile.avatar || 'initial'),
      welcomeSeen: Boolean(bundle.profile.welcomeSeen)
    };
    for (const asset of Array.isArray(bundle.assets) ? bundle.assets : []) {
      if (!asset?.id || !asset?.dataUrl || !['background', 'font'].includes(asset.type)) continue;
      const blob = dataURLToBlob(asset.dataUrl);
      await this.putAsset({ id: asset.id, type: asset.type, name: String(asset.name || 'Uploaded asset'), mime: blob.type || asset.mime || 'application/octet-stream', blob });
    }
    this.saveSettings(settings);
    this.saveProfile(profile);
    return { settings, profile };
  }
}

export function dataURLToBlob(dataUrl) {
  const [header, content] = dataUrl.split(',');
  const mime = header.match(/data:(.*?);base64/)?.[1] || 'application/octet-stream';
  const binary = atob(content || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
