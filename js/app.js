import { StorageManager, DEFAULT_SETTINGS, formatBytes } from './storage.js';
import { ClockEngine } from './clock.js';
import { AudioManager, SOUND_LIBRARY } from './audio.js';
import { BackgroundManager, BACKGROUNDS } from './backgrounds.js';
import { TimerEngine, formatDuration } from './timers.js';
import { YouTubeManager } from './youtube.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const makeId = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const storage = new StorageManager();
await storage.init();
let settings = storage.loadSettings();
let profile = storage.loadProfile();
let favoriteOnly = false;
let mainTimerId = null;
let activeAlert = null;
let selectedAlarmDays = [];
let wakeLock = null;
let youtubeProgressTimer = null;
let uploadedFontUrl = null;

const toast = (message, type = 'success') => {
  const region = $('#toastRegion');
  if (!region) return;
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : ''}`;
  item.textContent = message;
  region.append(item);
  setTimeout(() => item.remove(), 3400);
};

const persist = () => {
  const success = storage.saveSettings(settings);
  if (!success) toast('Không thể lưu cài đặt. Bộ nhớ trình duyệt có thể đã đầy.', 'error');
};

function avatarText() {
  if (profile.avatar && profile.avatar !== 'initial') return profile.avatar;
  return (profile.name || 'Guest').trim().charAt(0).toUpperCase() || 'G';
}

function updateProfileUI() {
  const name = profile.name || 'Guest';
  const avatar = avatarText();
  ['sidebarProfileName', 'topProfileName', 'settingsProfileName'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = name;
  });
  ['profileAvatar', 'topAvatar', 'settingsAvatar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = avatar;
  });
  const input = $('#profileNameInput');
  if (input) input.value = name === 'Guest' ? '' : name;
  const avatarSelect = $('#profileAvatarSelect');
  if (avatarSelect) avatarSelect.value = profile.avatar || 'initial';
  const welcomeName = $('#welcomeName');
  if (welcomeName && name !== 'Guest') welcomeName.value = name;
}

function completeWelcome(name) {
  const trimmed = String(name || '').trim().slice(0, 32);
  profile.name = trimmed || 'Guest';
  profile.avatar = profile.avatar || 'initial';
  profile.welcomeSeen = true;
  storage.saveProfile(profile);
  $('#welcomeOverlay').hidden = true;
  updateProfileUI();
  clockEngine.setSettings();
  toast(`Welcome${profile.name !== 'Guest' ? `, ${profile.name}` : ''}. Take your time.`);
}

function showWelcome(force = false) {
  if (!profile.welcomeSeen || force) {
    $('#welcomeOverlay').hidden = false;
    setTimeout(() => $('#welcomeName')?.focus(), 120);
  }
}

function showPage(name) {
  const valid = ['home', 'clock', 'sounds', 'music', 'timer', 'settings'];
  const page = valid.includes(name) ? name : 'home';
  $$('.page').forEach(element => element.classList.toggle('active', element.id === `page-${page}`));
  $$('[data-nav]').forEach(element => element.classList.toggle('active', element.dataset.nav === page));
  const title = document.getElementById('currentPageTitle');
  if (title) title.textContent = page.charAt(0).toUpperCase() + page.slice(1);
  $('#sidebar')?.classList.remove('mobile-open');
  if (page === 'clock') clockEngine.setSettings();
  if (page === 'sounds') renderSoundCards();
  if (page === 'settings') updateStorageEstimate();
  window.location.hash = page;
}

function showSettingsTab(name) {
  $$('[data-settings-tab]').forEach(button => button.classList.toggle('active', button.dataset.settingsTab === name));
  $$('[data-settings-pane]').forEach(pane => pane.classList.toggle('active', pane.dataset.settingsPane === name));
  if (name === 'background') renderBackgroundGallery();
  if (name === 'fonts') renderFontLibrary();
  if (name === 'profile') updateProfileUI();
  if (name === 'storage') updateStorageEstimate();
}

function setTheme(theme) {
  settings.theme = ['dark', 'light', 'warm'].includes(theme) ? theme : 'dark';
  document.body.classList.remove('theme-light', 'theme-warm');
  if (settings.theme === 'light') document.body.classList.add('theme-light');
  if (settings.theme === 'warm') document.body.classList.add('theme-warm');
  document.documentElement.style.colorScheme = settings.theme === 'light' ? 'light' : 'dark';
  $$('[data-theme]').forEach(button => button.classList.toggle('active', button.dataset.theme === settings.theme));
  persist();
}

function applyGlobalAppearance() {
  setTheme(settings.theme);
  document.documentElement.style.setProperty('--ui-scale', String((settings.uiScale || 100) / 100));
  document.documentElement.style.setProperty('--accent', settings.accentColor || '#b7c8bb');
  document.documentElement.style.setProperty('--anim-speed', $('#settingAnimationSpeed')?.value || '1');
  document.body.classList.toggle('no-glass', !settings.glassEnabled);
  const glassToggle = $('#glassEnabled');
  if (glassToggle) glassToggle.checked = settings.glassEnabled !== false;
  const scale = $('#uiScale'); if (scale) scale.value = settings.uiScale || 100;
  const scaleOutput = $('#uiScaleValue'); if (scaleOutput) scaleOutput.textContent = `${settings.uiScale || 100}%`;
  const accent = $('#accentColor'); if (accent) accent.value = settings.accentColor || '#b7c8bb';
  if (settings.clock.reducedMotion) document.body.classList.add('reduced-motion');
  else document.body.classList.remove('reduced-motion');
}

function setOutput(id, value) {
  const output = document.getElementById(`${id}Value`);
  if (output) output.textContent = value;
}

function syncClockControls() {
  const c = settings.clock;
  const setVal = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
  const setChecked = (id, value) => { const el = document.getElementById(id); if (el) el.checked = Boolean(value); };
  setVal('clockColor', c.color); setVal('clockOpacity', c.opacity); setVal('clockSize', c.size); setVal('clockWeight', c.weight);
  setVal('timezoneSelect', c.timezone); setVal('clockLocale', c.locale); setVal('datePattern', c.datePattern); setVal('separator', c.separator);
  setChecked('showSeconds', c.showSeconds); setChecked('showDate', c.showDate); setChecked('showWeekday', c.showWeekday); setChecked('showMonth', c.showMonth); setChecked('showYear', c.showYear); setChecked('showAmPm', c.showAmPm);
  setVal('clockFont', c.font); setVal('clockPosition', c.position || 'center'); setVal('letterSpacing', c.letterSpacing); setVal('shadowStrength', c.shadowStrength); setVal('customMessage', c.message);
  setChecked('minuteEffect', c.minuteEffect); setChecked('hourChime', c.hourChime); setChecked('motionEnabled', c.motionEnabled); setChecked('reducedMotion', c.reducedMotion);
  setVal('effectIntensity', c.effectIntensity); setVal('effectDuration', c.effectDuration);
  $$('[data-clock-style]').forEach(button => button.classList.toggle('selected', button.dataset.clockStyle === c.style));
  $$('#timeFormat button').forEach(button => button.classList.toggle('selected', Number(button.dataset.value) === Number(c.timeFormat)));
  setOutput('clockOpacity', `${c.opacity}%`); setOutput('clockSize', `${c.size}%`); setOutput('letterSpacing', c.letterSpacing); setOutput('shadowStrength', `${c.shadowStrength}%`); setOutput('effectIntensity', `${c.effectIntensity}%`);
}

function applyClockSetting(id, value) {
  const map = {
    clockColor: ['color', value], clockOpacity: ['opacity', Number(value)], clockSize: ['size', Number(value)],
    clockWeight: ['weight', Number(value)], timezoneSelect: ['timezone', value], clockLocale: ['locale', value],
    datePattern: ['datePattern', value], separator: ['separator', value], showSeconds: ['showSeconds', Boolean(value)],
    showDate: ['showDate', Boolean(value)], showWeekday: ['showWeekday', Boolean(value)], showMonth: ['showMonth', Boolean(value)], showYear: ['showYear', Boolean(value)],
    showAmPm: ['showAmPm', Boolean(value)], clockFont: ['font', value], letterSpacing: ['letterSpacing', Number(value)],
    shadowStrength: ['shadowStrength', Number(value)], customMessage: ['message', value], clockPosition: ['position', value], minuteEffect: ['minuteEffect', Boolean(value)],
    hourChime: ['hourChime', Boolean(value)], motionEnabled: ['motionEnabled', Boolean(value)], reducedMotion: ['reducedMotion', Boolean(value)],
    effectIntensity: ['effectIntensity', Number(value)], effectDuration: ['effectDuration', Number(value)]
  };
  if (!map[id]) return;
  settings.clock[map[id][0]] = map[id][1];
  if (id === 'reducedMotion') document.body.classList.toggle('reduced-motion', Boolean(value));
  if (id === 'clockFont' && value === 'custom' && !uploadedFontUrl) toast('Upload a font first in Clock Studio or Settings.', 'error');
  setOutput(id, id === 'clockOpacity' || id === 'clockSize' || id === 'shadowStrength' || id === 'effectIntensity' ? `${value}%` : value);
  persist(); clockEngine.setSettings();
}

function initClockControls() {
  syncClockControls();
  $$('[data-clock-style]').forEach(button => button.addEventListener('click', () => {
    settings.clock.style = button.dataset.clockStyle;
    $$('[data-clock-style]').forEach(item => item.classList.toggle('selected', item === button));
    persist(); clockEngine.setSettings();
  }));
  $$('.control-tab').forEach(button => button.addEventListener('click', () => {
    $$('.control-tab').forEach(item => item.classList.toggle('active', item === button));
    $$('.control-section').forEach(section => section.classList.toggle('active', section.dataset.clockSection === button.dataset.clockTab));
  }));
  $$('#timeFormat button').forEach(button => button.addEventListener('click', () => {
    settings.clock.timeFormat = Number(button.dataset.value);
    $$('#timeFormat button').forEach(item => item.classList.toggle('selected', item === button));
    persist(); clockEngine.setSettings();
  }));
  const ids = ['clockColor','clockOpacity','clockSize','clockWeight','timezoneSelect','clockLocale','datePattern','separator','showSeconds','showDate','showWeekday','showMonth','showYear','showAmPm','clockFont','clockPosition','letterSpacing','shadowStrength','customMessage','minuteEffect','hourChime','motionEnabled','reducedMotion','effectIntensity','effectDuration'];
  ids.forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    const event = el.type === 'range' || el.type === 'color' || el.type === 'text' ? 'input' : 'change';
    el.addEventListener(event, () => applyClockSetting(id, el.type === 'checkbox' ? el.checked : el.value));
  });
  $('#clockReset')?.addEventListener('click', () => {
    settings.clock = structuredClone(DEFAULT_SETTINGS.clock); syncClockControls(); persist(); clockEngine.setSettings(); toast('Clock style restored to defaults.');
  });
  $('#fontUpload')?.addEventListener('change', event => handleFontUpload(event.target.files?.[0]));
  $('#fontUploadSettings')?.addEventListener('change', event => handleFontUpload(event.target.files?.[0]));
}

async function handleFontUpload(file) {
  if (!file) return;
  const extension = file.name.split('.').pop().toLowerCase();
  if (!['ttf','otf','woff','woff2'].includes(extension)) { toast('Choose a TTF, OTF, WOFF or WOFF2 font.', 'error'); return; }
  if (file.size > 8 * 1024 * 1024) { toast('Font files must be smaller than 8 MB.', 'error'); return; }
  try {
    const id = makeId('font');
    await storage.putAsset({ id, type: 'font', name: file.name, mime: file.type || 'font/woff2', blob: file });
    const asset = await storage.getAsset(id);
    await loadCustomFont(asset);
    settings.clock.font = 'custom'; $('#clockFont').value = 'custom';
    persist(); clockEngine.setSettings(); renderFontLibrary(); toast('Custom font added to your local library.');
  } catch (error) { toast(error.message || 'Could not save the font.', 'error'); }
  finally { $('#fontUpload').value = ''; $('#fontUploadSettings').value = ''; }
}

async function loadCustomFont(asset) {
  if (!asset?.blob) return;
  if (uploadedFontUrl) URL.revokeObjectURL(uploadedFontUrl);
  uploadedFontUrl = URL.createObjectURL(asset.blob);
  try {
    const face = new FontFace('RelaxUploadedFont', `url(${uploadedFontUrl})`);
    await face.load(); document.fonts.add(face);
  } catch (error) { console.warn('Uploaded font could not be decoded.', error); toast('The font was saved, but this browser could not load it.', 'error'); }
}

async function loadSavedFonts() {
  const fonts = await storage.getAssets('font');
  if (fonts.length) await loadCustomFont(fonts[fonts.length - 1]);
  renderFontLibrary();
}

async function renderFontLibrary() {
  const list = $('#fontLibraryList');
  if (!list) return;
  const fonts = await storage.getAssets('font');
  if (!fonts.length) { list.innerHTML = '<p class="empty-note">No custom fonts uploaded.</p>'; return; }
  list.innerHTML = fonts.map(font => `<div class="asset-row"><span>${escapeHTML(font.name)}</span><small>FONT</small><button type="button" data-delete-font="${escapeHTML(font.id)}" aria-label="Xóa font">×</button></div>`).join('');
  $$('[data-delete-font]', list).forEach(button => button.addEventListener('click', async () => {
    await storage.deleteAsset(button.dataset.deleteFont); renderFontLibrary();
    if (settings.clock.font === 'custom') { settings.clock.font = 'Manrope'; $('#clockFont').value = 'Manrope'; persist(); clockEngine.setSettings(); }
    toast('Font removed from this device.');
  }));
}

function initBackgroundControls() {
  const b = settings.background;
  const controls = { backgroundBrightness: 'brightness', backgroundContrast: 'contrast', backgroundSaturation: 'saturation', backgroundBlur: 'blur', backgroundOverlay: 'overlay', backgroundMotion: 'motion', parallaxEnabled: 'parallax', weatherEnabled: 'weather', autoBackground: 'auto', nightBackground: 'nightId' };
  for (const [id, key] of Object.entries(controls)) {
    const el = document.getElementById(id); if (!el) continue;
    el.value = b[key]; if (el.type === 'checkbox') el.checked = Boolean(b[key]);
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
      b[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      const suffix = id === 'backgroundBlur' ? 'px' : '%';
      setOutput(id, `${el.value}${suffix}`);
      backgroundManager.apply(b, profile.name); persist();
    });
    const suffix = id === 'backgroundBlur' ? 'px' : id === 'backgroundMotion' ? '' : '%';
    setOutput(id, `${el.value}${suffix}`);
  }
  $('#randomBackground')?.addEventListener('click', () => {
    const ids = BACKGROUNDS.map(item => item.id).filter(id => id !== settings.background.id);
    settings.background.id = ids[Math.floor(Math.random() * ids.length)] || 'forest';
    backgroundManager.apply(settings.background, profile.name); renderBackgroundGallery(); persist();
  });
  $('#favoriteBackgrounds')?.addEventListener('click', () => {
    favoriteOnly = !favoriteOnly;
    $('#favoriteBackgrounds').textContent = favoriteOnly ? 'Show all scenes' : 'Show favorites';
    renderBackgroundGallery();
  });
  $('#backgroundUpload')?.addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const saved = await backgroundManager.saveUpload(file);
      settings.background.id = saved.id; persist(); backgroundManager.apply(settings.background, profile.name);
      renderBackgroundGallery(); renderBackgroundLibrary(); toast('Background added to your local library.');
    } catch (error) { toast(error.message || 'Could not upload background.', 'error'); }
    event.target.value = '';
  });
  renderBackgroundGallery(); renderBackgroundLibrary();
}

async function renderBackgroundGallery() {
  const gallery = $('#backgroundGallery'); if (!gallery) return;
  const uploads = await storage.getAssets('background');
  const all = [...BACKGROUNDS, ...uploads.map(item => ({ id: item.id, name: item.name, category: 'Your uploads' }))];
  const favorites = settings.background.favorites || [];
  const visible = favoriteOnly ? all.filter(item => favorites.includes(item.id)) : all;
  gallery.innerHTML = visible.map(item => {
    const source = backgroundManager.getSource(item.id);
    const selected = settings.background.id === item.id ? 'selected' : '';
    const isFav = favorites.includes(item.id);
    return `<button type="button" class="background-card ${selected}" data-background="${escapeHTML(item.id)}" aria-label="Chọn nền ${escapeHTML(item.name)}"><img src="${source}" alt="" loading="lazy"><span>${escapeHTML(item.name)}</span><span class="favorite-mark" data-favorite="${escapeHTML(item.id)}" role="button" tabindex="0" aria-label="Yêu thích ${escapeHTML(item.name)}">${isFav ? '♥' : '♡'}</span></button>`;
  }).join('') || '<p class="empty-note">No favorites yet. Tap the heart on a scene to save one.</p>';
  $$('[data-background]', gallery).forEach(button => button.addEventListener('click', event => {
    if (event.target.closest('[data-favorite]')) return;
    settings.background.id = button.dataset.background;
    backgroundManager.apply(settings.background, profile.name); renderBackgroundGallery(); persist();
  }));
  $$('[data-favorite]', gallery).forEach(button => {
    const toggle = event => {
      event.stopPropagation();
      const id = button.dataset.favorite; const favs = new Set(settings.background.favorites || []);
      favs.has(id) ? favs.delete(id) : favs.add(id);
      settings.background.favorites = [...favs]; persist(); renderBackgroundGallery();
    };
    button.addEventListener('click', toggle);
    button.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(event); } });
  });
}

async function renderBackgroundLibrary() {
  const list = $('#backgroundLibraryList'); if (!list) return;
  const assets = await storage.getAssets('background');
  if (!assets.length) { list.innerHTML = '<p class="empty-note">No uploaded backgrounds yet.</p>'; return; }
  list.innerHTML = assets.map(asset => `<div class="asset-row"><span>${escapeHTML(asset.name)}</span><small>IMAGE</small><button type="button" data-delete-background="${escapeHTML(asset.id)}" aria-label="Xóa ảnh">×</button></div>`).join('');
  $$('[data-delete-background]', list).forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.deleteBackground; await backgroundManager.removeUpload(id);
    if (settings.background.id === id) settings.background.id = 'forest';
    settings.background.favorites = (settings.background.favorites || []).filter(fav => fav !== id);
    persist(); backgroundManager.apply(settings.background, profile.name); renderBackgroundGallery(); renderBackgroundLibrary(); toast('Background removed.');
  }));
}

function renderSoundCards(filter = 'all') {
  const grid = $('#soundGrid'); if (!grid) return;
  const active = new Set(audioManager.getActive());
  const sounds = SOUND_LIBRARY.filter(sound => filter === 'all' || sound.category === filter);
  grid.innerHTML = sounds.map(sound => {
    const volume = Number(settings.audio.lastMix?.[sound.id] ?? 65);
    const playing = active.has(sound.id);
    return `<article class="sound-card ${playing ? 'playing' : ''}" data-sound-card="${sound.id}"><div class="sound-card-top"><span class="sound-icon">${sound.icon}</span><button class="sound-toggle" type="button" data-toggle-sound="${sound.id}" aria-label="${playing ? 'Tắt' : 'Bật'} ${escapeHTML(sound.name)}">${playing ? 'Ⅱ' : '▶'}</button></div><h3>${escapeHTML(sound.name)}</h3><p>${escapeHTML(sound.description)}</p><div class="sound-volume"><input type="range" min="0" max="100" value="${volume}" data-sound-volume="${sound.id}" aria-label="Âm lượng ${escapeHTML(sound.name)}"><span>${volume}%</span></div></article>`;
  }).join('');
  $$('[data-toggle-sound]', grid).forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.toggleSound;
    try { await audioManager.toggle(id, settings.audio.lastMix?.[id] ?? 65); }
    catch (error) { toast(error.message, 'error'); }
  }));
  $$('[data-sound-volume]', grid).forEach(input => input.addEventListener('input', () => {
    const id = input.dataset.soundVolume; const value = Number(input.value);
    settings.audio.lastMix = { ...settings.audio.lastMix, [id]: value };
    const output = input.nextElementSibling; if (output) output.textContent = `${value}%`;
    audioManager.setVolume(id, value); persist();
  }));
}

function refreshAudioUI(activeIds = audioManager.getActive()) {
  const active = new Set(activeIds);
  $$('[data-sound-card]').forEach(card => {
    const isOn = active.has(card.dataset.soundCard);
    card.classList.toggle('playing', isOn);
    const button = $('[data-toggle-sound]', card);
    if (button) { button.textContent = isOn ? 'Ⅱ' : '▶'; button.setAttribute('aria-label', `${isOn ? 'Tắt' : 'Bật'} ${card.dataset.soundCard}`); }
  });
  $$('[data-quick-sound]').forEach(button => button.classList.toggle('active', active.has(button.dataset.quickSound)));
  const dot = $('#quickSoundDot'); if (dot) dot.classList.toggle('on', active.size > 0);
  const status = $('#quickSoundStatus'); if (status) status.textContent = active.size ? `${active.size} sound layer${active.size > 1 ? 's' : ''} playing` : 'No sounds playing';
  $('#soundNavIndicator')?.classList.toggle('on', active.size > 0);
  if (settings.audio.remember) {
    settings.audio.lastActive = [...active];
    persist();
  }
}

function renderSoundPresets() {
  const list = $('#soundPresetList'); if (!list) return;
  const presets = settings.audio.presets || [];
  if (!presets.length) { list.innerHTML = '<p class="empty-note">Your favorite mixes will appear here.</p>'; return; }
  list.innerHTML = presets.map(preset => `<div class="preset-chip"><button type="button" data-play-preset="${escapeHTML(preset.id)}" aria-label="Phát ${escapeHTML(preset.name)}">▶</button><span>${escapeHTML(preset.name)}</span><button type="button" data-delete-preset="${escapeHTML(preset.id)}" aria-label="Xóa ${escapeHTML(preset.name)}">×</button></div>`).join('');
  $$('[data-play-preset]', list).forEach(button => button.addEventListener('click', async () => {
    const preset = presets.find(item => item.id === button.dataset.playPreset); if (!preset) return;
    audioManager.stopAll();
    for (const [id, volume] of Object.entries(preset.mix || {})) {
      try { await audioManager.start(id, volume); } catch (error) { toast(error.message, 'error'); }
    }
    toast(`Playing ${preset.name}.`);
  }));
  $$('[data-delete-preset]', list).forEach(button => button.addEventListener('click', () => {
    settings.audio.presets = presets.filter(item => item.id !== button.dataset.deletePreset); persist(); renderSoundPresets();
  }));
}

function initSoundUI() {
  $('#masterVolume').value = settings.audio.master;
  $('#masterVolumeValue').textContent = `${settings.audio.master}%`;
  $('#settingsMaster').value = settings.audio.master;
  $('#settingsMasterValue').textContent = `${settings.audio.master}%`;
  audioManager.setMaster(settings.audio.master);
  $('#masterVolume')?.addEventListener('input', event => {
    settings.audio.master = Number(event.target.value); $('#masterVolumeValue').textContent = `${settings.audio.master}%`;
    $('#settingsMaster').value = settings.audio.master; $('#settingsMasterValue').textContent = `${settings.audio.master}%`;
    audioManager.setMaster(settings.audio.master); persist();
  });
  $('#soundFilters')?.addEventListener('click', event => {
    const button = event.target.closest('[data-sound-filter]'); if (!button) return;
    $$('[data-sound-filter]').forEach(item => item.classList.toggle('active', item === button));
    renderSoundCards(button.dataset.soundFilter);
  });
  $('#stopAllSounds')?.addEventListener('click', () => { audioManager.stopAll(); toast('All ambient sounds stopped.'); });
  $('#quickSoundRow')?.addEventListener('click', async event => {
    const button = event.target.closest('[data-quick-sound]'); if (!button) return;
    try { await audioManager.toggle(button.dataset.quickSound, settings.audio.lastMix?.[button.dataset.quickSound] ?? 60); }
    catch (error) { toast(error.message, 'error'); }
  });
  $('#saveSoundPreset')?.addEventListener('click', () => {
    const active = audioManager.getActive();
    if (!active.length) { toast('Turn on at least one sound before saving a mix.', 'error'); return; }
    const name = window.prompt('Name this soundscape:', `My mix ${settings.audio.presets.length + 1}`);
    if (!name?.trim()) return;
    const mix = {};
    active.forEach(id => { mix[id] = settings.audio.lastMix?.[id] ?? 65; });
    settings.audio.presets.push({ id: makeId('mix'), name: name.trim().slice(0, 30), mix });
    persist(); renderSoundPresets(); toast('Soundscape saved.');
  });
  $('#rememberSounds').checked = Boolean(settings.audio.remember);
  renderSoundCards(); renderSoundPresets();
}

function renderYouTubeStatus(status) {
  const el = $('#youtubeStatus'); if (el) el.textContent = status;
  const play = $('#youtubePlay');
  if (play && youtubeManager?.ready) {
    const state = youtubeManager.player?.getPlayerState?.();
    play.textContent = state === window.YT?.PlayerState?.PLAYING ? 'Ⅱ' : '▶';
  }
}

function renderPlaylists() {
  const list = $('#playlistList'); if (!list) return;
  const playlists = settings.music.playlists || [];
  $('#playlistCount').textContent = String(playlists.length);
  if (!playlists.length) {
    list.innerHTML = '<div class="empty-state"><span>♫</span><strong>No playlists yet</strong><small>Add a YouTube playlist to start listening.</small></div>';
    return;
  }
  list.innerHTML = playlists.map(item => `<div class="playlist-item"><div class="playlist-cover">${item.kind === 'playlist' ? '♫' : '▶'}</div><div class="playlist-info"><strong>${escapeHTML(item.title || (item.kind === 'playlist' ? 'YouTube playlist' : 'YouTube video'))}</strong><small>${item.kind === 'playlist' ? 'PLAYLIST' : 'VIDEO'} · ${escapeHTML(item.id)}</small></div><button type="button" data-play-youtube="${escapeHTML(item.id)}" aria-label="Phát">▶</button><button type="button" data-delete-youtube="${escapeHTML(item.id)}" aria-label="Xóa">×</button></div>`).join('');
  $$('[data-play-youtube]', list).forEach(button => button.addEventListener('click', async () => {
    const item = playlists.find(entry => entry.id === button.dataset.playYoutube); if (!item) return;
    try { await youtubeManager.load(item); }
    catch (error) { toast(error.message, 'error'); }
  }));
  $$('[data-delete-youtube]', list).forEach(button => button.addEventListener('click', () => {
    settings.music.playlists = playlists.filter(entry => entry.id !== button.dataset.deleteYoutube); persist(); renderPlaylists();
  }));
}

function initMusicUI() {
  $('#youtubeVolume').value = settings.music.volume;
  $('#youtubeVolumeValue').textContent = `${settings.music.volume}%`;
  $('#defaultYoutubeVolume').value = settings.music.volume;
  $('#defaultYoutubeVolumeValue').textContent = `${settings.music.volume}%`;
  $('#compactPlayer').checked = settings.music.compact !== false;
  youtubeManager.setVolume(settings.music.volume);
  $('#playlistForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const input = $('#playlistInput');
    try {
      const item = await youtubeManager.addInput(input.value);
      const duplicate = settings.music.playlists.some(entry => entry.id === item.id);
      if (!duplicate) settings.music.playlists.unshift(item);
      persist(); renderPlaylists(); input.value = '';
    } catch (error) { toast(error.message || 'Could not add this YouTube link.', 'error'); }
  });
  $('#youtubePlay')?.addEventListener('click', () => youtubeManager.togglePlay());
  $('#youtubeNext')?.addEventListener('click', () => youtubeManager.next());
  $('#youtubePrev')?.addEventListener('click', () => youtubeManager.previous());
  $('#youtubeMute')?.addEventListener('click', () => {
    const muted = youtubeManager.toggleMute(); $('#youtubeMute').textContent = muted ? '◌' : '◖';
  });
  $('#youtubeVolume')?.addEventListener('input', event => {
    settings.music.volume = Number(event.target.value); youtubeManager.setVolume(settings.music.volume);
    $('#youtubeVolumeValue').textContent = `${settings.music.volume}%`; $('#defaultYoutubeVolume').value = settings.music.volume;
    $('#defaultYoutubeVolumeValue').textContent = `${settings.music.volume}%`; persist();
  });
  $('#openYoutube')?.addEventListener('click', () => { const url = youtubeManager.getCurrentUrl(); if (url) window.open(url, '_blank', 'noopener,noreferrer'); });
  $('#youtubeShowHide')?.addEventListener('click', () => youtubeManager.hide(!youtubeManager.showing));
  renderPlaylists();
  youtubeProgressTimer = setInterval(() => {
    const { current, duration } = youtubeManager.getProgress();
    if (!duration) return;
    const fmt = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
    $('#youtubeProgressText').textContent = `${fmt(current)} / ${fmt(duration)}`;
  }, 1000);
}

function renderTimeTools(snapshot = timerEngine.snapshot()) {
  const timer = mainTimerId ? snapshot.timers.find(item => item.id === mainTimerId) : null;
  const current = timer ? timer.displayRemainingMs : 5 * 60_000;
  $('#countdownDisplay').textContent = formatDuration(current);
  const ring = $('#timerRing');
  if (ring) {
    const progress = timer ? 1 - current / timer.durationMs : 0;
    ring.style.strokeDashoffset = String(603 - Math.min(1, Math.max(0, progress)) * 603);
  }
  $('#timerStart').textContent = timer?.running ? 'Timer running' : timer && !timer.completed ? 'Resume timer' : 'Start timer';
  $('#timerPause').disabled = !timer?.running;
  $('#timerStart').disabled = Boolean(timer?.running);
  $('#timerState').textContent = timer?.completed ? 'TIME COMPLETE' : timer?.running ? 'COUNTING DOWN' : timer ? 'PAUSED' : 'READY TO BEGIN';
  const list = $('#activeTimerList');
  const active = snapshot.timers.filter(item => !item.completed);
  $('#activeTimerCount').textContent = String(active.length);
  if (list) list.innerHTML = snapshot.timers.length ? snapshot.timers.map(item => `<div class="active-timer-item"><span>${escapeHTML(item.label)}</span><strong>${formatDuration(item.displayRemainingMs)}</strong><div>${item.completed ? '<span class="muted-copy">Done</span>' : item.running ? `<button type="button" data-pause-timer="${item.id}" aria-label="Tạm dừng">Ⅱ</button>` : `<button type="button" data-resume-timer="${item.id}" aria-label="Tiếp tục">▶</button>`}<button type="button" data-delete-timer="${item.id}" aria-label="Xóa">×</button></div></div>`).join('') : '<p class="empty-note">No active timers.</p>';
  $$('[data-pause-timer]').forEach(button => button.addEventListener('click', () => timerEngine.pauseTimer(button.dataset.pauseTimer)));
  $$('[data-resume-timer]').forEach(button => button.addEventListener('click', () => timerEngine.resumeTimer(button.dataset.resumeTimer)));
  $$('[data-delete-timer]').forEach(button => button.addEventListener('click', () => { if (mainTimerId === button.dataset.deleteTimer) mainTimerId = null; timerEngine.removeTimer(button.dataset.deleteTimer); }));

  const watch = snapshot.stopwatch;
  $('#stopwatchDisplay').textContent = formatDuration(watch.displayElapsedMs, true);
  $('#stopwatchStart').textContent = watch.running ? 'Pause' : watch.displayElapsedMs ? 'Resume' : 'Start';
  $('#stopwatchStart').disabled = false;
  $('#stopwatchLap').disabled = !watch.running;
  $('#lapList').innerHTML = watch.laps.length ? watch.laps.map((lap, index) => `<div class="lap-row"><span>Lap ${watch.laps.length - index}</span><span>${formatDuration(lap.elapsedMs, true)}</span><span>+${formatDuration(lap.splitMs, true)}</span></div>`).join('') : '<p class="empty-note">Your laps will appear here.</p>';

  const p = snapshot.pomodoro;
  $('#pomodoroDisplay').textContent = formatDuration(p.displayRemainingMs);
  $('#pomodoroMode').textContent = p.mode === 'focus' ? 'FOCUS TIME' : p.mode === 'long' ? 'LONG BREAK' : 'SHORT BREAK';
  $('#pomodoroStart').textContent = p.running ? 'Session running' : 'Start';
  $('#pomodoroStart').disabled = p.running;
  $('#pomodoroPause').disabled = !p.running;
  $('#pomodoroProgress').style.width = `${Math.max(0, Math.min(100, (1 - p.displayRemainingMs / p.durationMs) * 100))}%`;
  $('#pomodoroSessionLabel').textContent = `SESSION ${p.session} · ${p.mode === 'focus' ? p.focus : p.mode === 'long' ? p.longBreak : p.shortBreak} MINUTES`;
  $$('#sessionDots i').forEach((dot, index) => dot.classList.toggle('filled', index < ((p.session - 1) % p.sessionsBeforeLong)));
  $('#homePomodoroTime').textContent = formatDuration(p.displayRemainingMs);
  $('#homePomodoroState').textContent = p.running ? (p.mode === 'focus' ? 'FOCUS IN PROGRESS' : 'BREAK IN PROGRESS') : 'READY WHEN YOU ARE';
  $('#homePomodoroProgress').style.width = `${Math.max(0, Math.min(100, (1 - p.displayRemainingMs / p.durationMs) * 100))}%`;
  $('#homeSessionCount').textContent = `${p.focus} min focus · ${p.shortBreak} min rest`;
}

function renderAlarms() {
  const alarms = settings.timer.alarms || [];
  $('#alarmCount').textContent = String(alarms.length);
  const list = $('#alarmList'); if (!list) return;
  if (!alarms.length) { list.innerHTML = '<div class="empty-state"><span>◷</span><strong>No alarms set</strong><small>Your reminders will live here.</small></div>'; return; }
  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  list.innerHTML = alarms.map(alarm => {
    const repeat = alarm.date ? alarm.date : alarm.days?.length ? alarm.days.map(day => dayNames[day]).join(' · ') : 'Once';
    return `<div class="alarm-item"><div class="alarm-item-time">${escapeHTML(alarm.time)}</div><div class="alarm-item-info"><strong>${escapeHTML(alarm.name || 'Alarm')}</strong><small>${escapeHTML(repeat)}${alarm.snoozed ? ' · Snoozed' : ''}</small></div><div class="alarm-item-actions"><label class="mini-switch"><input type="checkbox" data-alarm-toggle="${alarm.id}" ${alarm.enabled ? 'checked' : ''}><i></i></label><button type="button" data-delete-alarm="${alarm.id}" aria-label="Xóa báo thức">×</button></div></div>`;
  }).join('');
  $$('[data-alarm-toggle]').forEach(input => input.addEventListener('change', () => {
    const alarm = alarms.find(item => item.id === input.dataset.alarmToggle); if (alarm) { alarm.enabled = input.checked; alarm.nextFireAt = null; alarm.snoozedUntil = null; alarm.snoozed = false; persist(); timerEngine.setAlarms(alarms); }
  }));
  $$('[data-delete-alarm]').forEach(button => button.addEventListener('click', () => {
    settings.timer.alarms = alarms.filter(item => item.id !== button.dataset.deleteAlarm);
    timerEngine.setAlarms(settings.timer.alarms); persist(); renderAlarms(); toast('Alarm deleted.');
  }));
}

function showAlert({ title, message, kind, id = null, snoozeMinutes = 0 }) {
  activeAlert = { kind, id, snoozeMinutes };
  $('#alarmModalTitle').textContent = title;
  $('#alarmModalText').textContent = message;
  $('#alarmSnoozeButton').hidden = !snoozeMinutes;
  $('#alarmSnoozeButton').textContent = snoozeMinutes ? `Snooze ${snoozeMinutes} min` : 'Snooze';
  $('#alarmOverlay').hidden = false;
  if (settings.alarm.notifications && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body: message, icon: 'assets/favicon.svg' }); } catch { /* notifications are optional */ }
  }
}

function hideAlert() {
  $('#alarmOverlay').hidden = true;
  activeAlert = null;
  audioManager.stopChime();
}

function initTimerUI() {
  const t = settings.timer;
  $('#timerChime').value = t.defaultSound || 'soft-bell';
  $('#defaultTimerSound').value = t.defaultSound || 'soft-bell';
  $('#focusDuration').value = t.focus || 25; $('#shortBreakDuration').value = t.shortBreak || 5; $('#longBreakDuration').value = t.longBreak || 15;
  $('#sessionsBeforeLong').value = t.sessionsBeforeLong || 4; $('#autoStartBreaks').checked = Boolean(t.autoStartBreaks);
  timerEngine.configurePomodoro({ focus: t.focus, shortBreak: t.shortBreak, longBreak: t.longBreak, sessionsBeforeLong: t.sessionsBeforeLong, autoStartBreaks: t.autoStartBreaks });
  $('#quickTimes')?.addEventListener('click', event => {
    const button = event.target.closest('[data-minutes]'); if (!button) return;
    const minutes = Number(button.dataset.minutes); $('#timerHours').value = Math.floor(minutes / 60); $('#timerMinutes').value = minutes % 60; $('#timerSeconds').value = 0;
    $$('[data-minutes]').forEach(item => item.classList.toggle('selected', item === button));
  });
  $('#timerStart')?.addEventListener('click', async () => {
    try { await audioManager.unlock(); } catch { /* timer still works without sound */ }
    const existing = mainTimerId && timerEngine.timers.get(mainTimerId);
    if (existing && !existing.completed) timerEngine.resumeTimer(mainTimerId);
    else {
      const hours = Math.max(0, Math.min(99, Number($('#timerHours').value) || 0));
      const minutes = Math.max(0, Math.min(59, Number($('#timerMinutes').value) || 0));
      const seconds = Math.max(0, Math.min(59, Number($('#timerSeconds').value) || 0));
      const duration = (hours * 3600 + minutes * 60 + seconds) * 1000;
      if (!duration) { toast('Enter a timer duration greater than zero.', 'error'); return; }
      const timerId = timerEngine.addTimer(duration, 'Countdown', $('#timerChime').value);
      const timerRecord = timerEngine.timers.get(timerId);
      if (timerRecord) timerRecord.repeat = $('#timerChimeRepeat').value;
    }
    requestWakeLock();
  });
  $('#timerPause')?.addEventListener('click', () => { if (mainTimerId) timerEngine.pauseTimer(mainTimerId); releaseWakeLock(); });
  $('#timerReset')?.addEventListener('click', () => { if (mainTimerId) timerEngine.removeTimer(mainTimerId); mainTimerId = null; renderTimeTools(); releaseWakeLock(); });
  $('#previewTimerChime')?.addEventListener('click', async () => {
    try { await audioManager.playChime($('#timerChime').value, { volume: settings.alarm.volume }); }
    catch (error) { toast(error.message, 'error'); }
  });
  $('#stopwatchStart')?.addEventListener('click', () => { if (timerEngine.stopwatch.running) timerEngine.pauseStopwatch(); else timerEngine.startStopwatch(); });
  $('#stopwatchLap')?.addEventListener('click', () => timerEngine.lapStopwatch());
  $('#stopwatchReset')?.addEventListener('click', () => timerEngine.resetStopwatch());
  $('#pomodoroStart')?.addEventListener('click', async () => {
    try { await audioManager.unlock(); } catch { /* optional */ }
    timerEngine.startPomodoro(); requestWakeLock();
  });
  $('#pomodoroPause')?.addEventListener('click', () => { timerEngine.pausePomodoro(); releaseWakeLock(); });
  $('#pomodoroReset')?.addEventListener('click', () => { timerEngine.resetPomodoro(); releaseWakeLock(); });
  const updatePomoConfig = () => {
    settings.timer.focus = Number($('#focusDuration').value) || 25;
    settings.timer.shortBreak = Number($('#shortBreakDuration').value) || 5;
    settings.timer.longBreak = Number($('#longBreakDuration').value) || 15;
    settings.timer.sessionsBeforeLong = Number($('#sessionsBeforeLong').value) || 4;
    settings.timer.autoStartBreaks = $('#autoStartBreaks').checked;
    timerEngine.configurePomodoro({ focus: settings.timer.focus, shortBreak: settings.timer.shortBreak, longBreak: settings.timer.longBreak, sessionsBeforeLong: settings.timer.sessionsBeforeLong, autoStartBreaks: settings.timer.autoStartBreaks });
    persist();
  };
  ['focusDuration','shortBreakDuration','longBreakDuration','sessionsBeforeLong','autoStartBreaks'].forEach(id => document.getElementById(id)?.addEventListener('change', updatePomoConfig));
  $('#timerChime')?.addEventListener('change', event => { settings.timer.defaultSound = event.target.value; persist(); });

  $$('.timer-tab').forEach(button => button.addEventListener('click', () => {
    $$('.timer-tab').forEach(item => item.classList.toggle('active', item === button));
    $$('.timer-section').forEach(section => section.classList.toggle('active', section.dataset.timerSection === button.dataset.timerTab));
  }));
  $('#weekdayPicker')?.addEventListener('click', event => {
    const button = event.target.closest('[data-day]'); if (!button) return;
    const day = Number(button.dataset.day); const set = new Set(selectedAlarmDays);
    set.has(day) ? set.delete(day) : set.add(day); selectedAlarmDays = [...set]; button.classList.toggle('selected', set.has(day));
  });
  $('#alarmForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const time = $('#alarmTime').value;
    const date = $('#alarmDate').value;
    if (!time) { toast('Choose an alarm time.', 'error'); return; }
    if (date && new Date(`${date}T${time}:00`).getTime() <= Date.now()) { toast('Choose a future date and time.', 'error'); return; }
    const alarm = { id: makeId('alarm'), time, date, name: $('#alarmName').value.trim() || 'Alarm', days: [...selectedAlarmDays], sound: $('#alarmSound').value, repeat: $('#alarmRepeat').value, snooze: Number($('#alarmSnooze').value), enabled: true, createdAt: Date.now() };
    settings.timer.alarms.push(alarm); timerEngine.setAlarms(settings.timer.alarms); persist(); renderAlarms();
    $('#alarmName').value = ''; $('#alarmDate').value = ''; selectedAlarmDays = []; $$('#weekdayPicker button').forEach(button => button.classList.remove('selected'));
    toast('Alarm saved. Keep Relax Clock open for it to be checked.');
  });
  $('#alarmStop')?.addEventListener('click', hideAlert);
  $('#alarmSnoozeButton')?.addEventListener('click', () => {
    if (activeAlert?.kind === 'alarm' && activeAlert.id) {
      timerEngine.snoozeAlarm(activeAlert.id, activeAlert.snoozeMinutes);
      toast(`Alarm snoozed for ${activeAlert.snoozeMinutes} minutes.`);
    } else if (activeAlert?.kind === 'timer') {
      timerEngine.addTimer(5 * 60_000, 'Snooze', settings.timer.defaultSound || 'soft-bell');
    }
    hideAlert();
  });
  renderAlarms(); renderTimeTools();
}

async function requestWakeLock() {
  if (!settings.timer.wakeLock || !('wakeLock' in navigator) || wakeLock) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch { /* unavailable or denied */ }
}
function releaseWakeLock() { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }

function syncSettingsControls() {
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
  const check = (id, value) => { const el = document.getElementById(id); if (el) el.checked = Boolean(value); };
  set('clockGreeting', settings.clock.greeting || ''); set('clockTimezoneSetting', settings.clock.timezone || 'local');
  set('uiScale', settings.uiScale || 100); set('accentColor', settings.accentColor || '#b7c8bb'); check('glassEnabled', settings.glassEnabled);
  set('settingAnimationSpeed', '1'); check('settingAnimations', settings.clock.motionEnabled); check('settingReducedMotion', settings.clock.reducedMotion);
  check('rememberSounds', settings.audio.remember); set('settingsMaster', settings.audio.master); set('settingsMasterValue', `${settings.audio.master}%`);
  set('defaultYoutubeVolume', settings.music.volume); check('compactPlayer', settings.music.compact);
  set('defaultTimerSound', settings.timer.defaultSound || 'soft-bell'); check('wakeLockEnabled', settings.timer.wakeLock);
  set('alarmVolumeSetting', settings.alarm.volume); check('desktopNotifications', settings.alarm.notifications);
  setOutput('uiScale', `${settings.uiScale}%`); setOutput('settingsMaster', `${settings.audio.master}%`);
  setOutput('defaultYoutubeVolume', `${settings.music.volume}%`); setOutput('alarmVolumeSetting', `${settings.alarm.volume}%`);
  $('#settingsProfileName').textContent = profile.name || 'Guest';
}

function initSettingsUI() {
  syncSettingsControls();
  $('#settingsNav')?.addEventListener('click', event => {
    const button = event.target.closest('[data-settings-tab]'); if (button) showSettingsTab(button.dataset.settingsTab);
  });
  $$('[data-theme]').forEach(button => button.addEventListener('click', () => setTheme(button.dataset.theme)));
  $('#uiScale')?.addEventListener('input', event => {
    settings.uiScale = Number(event.target.value); setOutput('uiScale', `${settings.uiScale}%`);
    document.documentElement.style.setProperty('--ui-scale', String(settings.uiScale / 100)); persist();
  });
  $('#accentColor')?.addEventListener('input', event => {
    settings.accentColor = event.target.value; document.documentElement.style.setProperty('--accent', settings.accentColor); persist();
  });
  $('#glassEnabled')?.addEventListener('change', event => {
    settings.glassEnabled = event.target.checked; document.body.classList.toggle('no-glass', !settings.glassEnabled); persist();
  });
  $('#clockGreeting')?.addEventListener('input', event => { settings.clock.greeting = event.target.value; persist(); clockEngine.setSettings(); });
  $('#clockTimezoneSetting')?.addEventListener('change', event => {
    settings.clock.timezone = event.target.value; syncClockControls(); persist(); clockEngine.setSettings();
  });
  $('#settingAnimations')?.addEventListener('change', event => {
    settings.clock.motionEnabled = event.target.checked;
    document.body.classList.toggle('animations-off', !event.target.checked); persist();
  });
  $('#settingReducedMotion')?.addEventListener('change', event => {
    settings.clock.reducedMotion = event.target.checked; document.body.classList.toggle('reduced-motion', event.target.checked);
    $('#reducedMotion').checked = event.target.checked; persist(); clockEngine.setSettings();
  });
  $('#settingAnimationSpeed')?.addEventListener('change', event => { document.documentElement.style.setProperty('--anim-speed', event.target.value); });
  $('#rememberSounds')?.addEventListener('change', event => { settings.audio.remember = event.target.checked; persist(); });
  $('#settingsMaster')?.addEventListener('input', event => {
    settings.audio.master = Number(event.target.value); setOutput('settingsMaster', `${settings.audio.master}%`);
    $('#masterVolume').value = settings.audio.master; $('#masterVolumeValue').textContent = `${settings.audio.master}%`;
    audioManager.setMaster(settings.audio.master); persist();
  });
  $('#defaultYoutubeVolume')?.addEventListener('input', event => {
    settings.music.volume = Number(event.target.value); setOutput('defaultYoutubeVolume', `${settings.music.volume}%`);
    $('#youtubeVolume').value = settings.music.volume; $('#youtubeVolumeValue').textContent = `${settings.music.volume}%`;
    youtubeManager.setVolume(settings.music.volume); persist();
  });
  $('#wakeLockEnabled')?.addEventListener('change', event => { settings.timer.wakeLock = event.target.checked; if (!event.target.checked) releaseWakeLock(); persist(); });
  $('#alarmVolumeSetting')?.addEventListener('input', event => {
    settings.alarm.volume = Number(event.target.value); setOutput('alarmVolumeSetting', `${settings.alarm.volume}%`);
    audioManager.setAlarmVolume(settings.alarm.volume); persist();
  });
  $('#desktopNotifications')?.addEventListener('change', event => { settings.alarm.notifications = event.target.checked; persist(); });
  $('#requestNotificationPermission')?.addEventListener('click', async () => {
    if (!('Notification' in window)) { toast('This browser does not support desktop notifications.', 'error'); return; }
    const result = await Notification.requestPermission();
    settings.alarm.notifications = result === 'granted'; $('#desktopNotifications').checked = settings.alarm.notifications; persist();
    toast(result === 'granted' ? 'Desktop notifications enabled.' : 'Notification permission was not granted.', result === 'granted' ? 'success' : 'error');
  });
  $('#saveProfile')?.addEventListener('click', () => {
    profile.name = $('#profileNameInput').value.trim().slice(0, 32) || 'Guest';
    profile.avatar = $('#profileAvatarSelect').value || 'initial';
    profile.welcomeSeen = true; storage.saveProfile(profile); updateProfileUI(); clockEngine.setSettings(); toast('Local profile saved.');
  });
  $('#guestMode')?.addEventListener('click', () => {
    profile.name = 'Guest'; profile.avatar = 'initial'; profile.welcomeSeen = true;
    storage.saveProfile(profile); updateProfileUI(); clockEngine.setSettings(); toast('You are now using the Guest profile.');
  });
  $('#replayWelcome')?.addEventListener('click', () => showWelcome(true));
  $('#exportData')?.addEventListener('click', exportBackup);
  $('#importData')?.addEventListener('change', event => importBackup(event.target.files?.[0]));
  $('#clearData')?.addEventListener('click', async () => {
    if (!window.confirm('Delete all Relax Clock data saved in this browser? This cannot be undone.')) return;
    await storage.clearAll(); window.location.reload();
  });
  $('#settingsReset')?.addEventListener('click', () => {
    if (!window.confirm('Restore all preferences to their default values? Your profile, uploaded assets, playlists and alarms will be cleared from settings.')) return;
    settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); persist(); window.location.reload();
  });
  renderFontLibrary();
}

async function exportBackup() {
  try {
    const bundle = await storage.exportBundle(settings, profile);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `relax-clock-backup-${new Date().toISOString().slice(0,10)}.json`;
    link.click(); URL.revokeObjectURL(url); toast('Backup exported. Keep it somewhere safe.');
  } catch (error) { toast(error.message || 'Could not export backup.', 'error'); }
}

async function importBackup(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const bundle = JSON.parse(text);
    await storage.importBundle(bundle);
    toast('Backup imported. Reloading your space…');
    setTimeout(() => window.location.reload(), 700);
  } catch (error) { toast(error.message || 'The backup file is invalid.', 'error'); }
  finally { $('#importData').value = ''; }
}

async function updateStorageEstimate() {
  const el = $('#storageEstimate'); if (!el) return;
  const estimate = await storage.estimate();
  el.textContent = estimate.quota ? `${formatBytes(estimate.usage)} / ${formatBytes(estimate.quota)}` : `${formatBytes(estimate.usage)} estimated locally`;
}

function initNavigation() {
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-nav]');
    if (target) { event.preventDefault(); showPage(target.dataset.nav); }
  });
  $('[data-open-pomodoro]')?.addEventListener('click', async () => {
    showPage('timer');
    const tab = $('[data-timer-tab="pomodoro"]'); tab?.click();
    try { await audioManager.unlock(); } catch { /* optional */ }
    timerEngine.startPomodoro(); requestWakeLock();
  });
  $('#profileShortcut')?.addEventListener('click', () => { showPage('settings'); showSettingsTab('profile'); });
  $('#topProfile')?.addEventListener('click', () => { showPage('settings'); showSettingsTab('profile'); });
  $('#quickSettings')?.addEventListener('click', () => { showPage('settings'); showSettingsTab('appearance'); });
  $('#toggleFullscreen')?.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch { toast('Fullscreen is not available here.', 'error'); }
  });
  $('#mobileMenu')?.addEventListener('click', () => $('#sidebar').classList.toggle('mobile-open'));
  document.addEventListener('click', event => {
    const sidebar = $('#sidebar');
    if (innerWidth <= 760 && sidebar?.classList.contains('mobile-open') && !sidebar.contains(event.target) && !event.target.closest('#mobileMenu')) sidebar.classList.remove('mobile-open');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      $('#sidebar')?.classList.remove('mobile-open');
      if (!$('#alarmOverlay').hidden) hideAlert();
      if (!$('#welcomeOverlay').hidden && profile.welcomeSeen) $('#welcomeOverlay').hidden = true;
    }
  });
  window.addEventListener('hashchange', () => {
    const page = location.hash.replace('#', '');
    if (['home','clock','sounds','music','timer','settings'].includes(page)) showPage(page);
  });
}

function initWelcome() {
  $('#welcomeForm')?.addEventListener('submit', event => { event.preventDefault(); completeWelcome($('#welcomeName').value); });
  $('#welcomeGuest')?.addEventListener('click', () => completeWelcome('Guest'));
  updateProfileUI(); showWelcome();
}

function applyBackgroundSettings() {
  backgroundManager.apply(settings.background, profile.name);
  const values = {
    backgroundBrightness: settings.background.brightness, backgroundContrast: settings.background.contrast,
    backgroundSaturation: settings.background.saturation, backgroundBlur: settings.background.blur,
    backgroundOverlay: settings.background.overlay, backgroundMotion: settings.background.motion
  };
  for (const [id, value] of Object.entries(values)) {
    const input = document.getElementById(id); if (input) input.value = value;
    setOutput(id, `${value}${id === 'backgroundBlur' ? 'px' : id === 'backgroundMotion' ? '' : '%'}`);
  }
}

let clockEngine;
let backgroundManager;
let audioManager;
let timerEngine;
let youtubeManager;

async function init() {
  backgroundManager = new BackgroundManager(storage);
  await backgroundManager.init();
  audioManager = new AudioManager(() => settings, refreshAudioUI);
  timerEngine = new TimerEngine({
    onUpdate: snapshot => renderTimeTools(snapshot),
    onTimerComplete: timer => {
      audioManager.playChime(timer.chime || settings.timer.defaultSound, { volume: settings.alarm.volume, repeat: timer.repeat === 'loop' ? 1 : Number(timer.repeat || 3), loop: timer.repeat === 'loop', gap: 700 }).catch(error => toast(error.message, 'error'));
      showAlert({ title: 'Timer complete', message: `${timer.label} has finished. Take a moment to reset.`, kind: 'timer', id: timer.id, snoozeMinutes: 5 });
      releaseWakeLock();
    },
    onPomodoroComplete: (mode, session) => {
      audioManager.playChime(settings.timer.defaultSound || 'soft-bell', { volume: settings.alarm.volume, repeat: 2, gap: 800 }).catch(() => {});
      showAlert({ title: mode === 'focus' ? 'Focus session complete' : 'Break complete', message: mode === 'focus' ? `Session ${session} is complete. Give yourself a gentle break.` : 'Your break is over. Ready when you are.', kind: 'pomodoro' });
      if (timerEngine.pomodoro.running) requestWakeLock(); else releaseWakeLock();
    },
    onPomodoroPhase: mode => toast(mode === 'focus' ? 'Back to focus.' : 'Break time. Breathe easy.'),
    onAlarm: alarm => {
      audioManager.playChime(alarm.sound || 'soft-bell', { volume: settings.alarm.volume, repeat: alarm.repeat === 'loop' ? 1 : Number(alarm.repeat || 3), loop: alarm.repeat === 'loop', gap: 850 }).catch(error => toast(error.message, 'error'));
      showAlert({ title: alarm.name || 'Alarm', message: `It is ${alarm.time}. ${alarm.snooze ? 'You can snooze this reminder.' : 'Time for your reminder.'}`, kind: 'alarm', id: alarm.id, snoozeMinutes: alarm.snooze || 0 });
    },
    onAlarmsChanged: alarms => { settings.timer.alarms = alarms; persist(); renderAlarms(); }
  });
  timerEngine.setAlarms(settings.timer.alarms || []);
  clockEngine = new ClockEngine(() => settings.clock, {
    getName: () => profile.name,
    onMinute: clockSettings => {
      if (!clockSettings.minuteEffect || clockSettings.reducedMotion || !clockSettings.motionEnabled) return;
      const hero = $('#homeHero'); hero?.style.setProperty('--minute-glow', String(Math.max(0, Math.min(100, Number(clockSettings.effectIntensity) || 0)) / 100)); hero?.classList.remove('minute-glow'); void hero?.offsetWidth; hero?.classList.add('minute-glow');
      setTimeout(() => hero?.classList.remove('minute-glow'), Number(clockSettings.effectDuration) || 350);
    },
    onHour: clockSettings => {
      if (clockSettings.hourChime && audioManager.context?.state === 'running') audioManager.playChime('soft-chime', { volume: settings.alarm.volume, repeat: 1 }).catch(() => {});
    },
    onDigitChange: () => {
      if (settings.clock.reducedMotion || !settings.clock.motionEnabled) return;
      $$('.clock-variant').forEach(element => { element.classList.remove('digit-tick'); void element.offsetWidth; element.classList.add('digit-tick'); });
    }
  });
  clockEngine.addTarget($('#clockMount'), 'home');
  clockEngine.addTarget($('#clockPreviewMount'), 'preview');
  youtubeManager = new YouTubeManager({
    onStatus: renderYouTubeStatus,
    onVideo: ({ title, subtitle, url }) => {
      $('#youtubeTitle').textContent = title || 'Now playing'; $('#youtubeSubTitle').textContent = subtitle || 'YouTube';
      $('#openYoutube').disabled = !url;
      $('#youtubeProgressText').textContent = 'YouTube controls';
      $('#youtubePlaceholder').classList.add('hidden');
      $('#youtubePlay').textContent = 'Ⅱ';
    },
    onError: message => toast(message, 'error')
  });

  applyGlobalAppearance();
  initNavigation(); initWelcome(); initClockControls(); initBackgroundControls();
  applyBackgroundSettings(); initSoundUI(); initMusicUI(); initTimerUI(); initSettingsUI();
  await loadSavedFonts();
  clockEngine.start(); timerEngine.start();
  setInterval(() => backgroundManager.apply(settings.background, profile.name), 60_000);
  renderTimeTools(); renderAlarms(); refreshAudioUI();
  if (settings.audio.remember && Array.isArray(settings.audio.lastActive) && settings.audio.lastActive.length) {
    toast('Your last sound mix is remembered. Tap a sound to resume it.', 'success');
  }
  const initialPage = location.hash.replace('#', '');
  if (['home','clock','sounds','music','timer','settings'].includes(initialPage)) showPage(initialPage);
  window.addEventListener('beforeunload', () => {
    clockEngine.stop(); timerEngine.stop(); releaseWakeLock(); backgroundManager.destroy();
    if (uploadedFontUrl) URL.revokeObjectURL(uploadedFontUrl);
  });
}

init().catch(error => {
  console.error('Relax Clock initialization failed:', error);
  toast(`Relax Clock could not initialize: ${error.message}`, 'error');
});
