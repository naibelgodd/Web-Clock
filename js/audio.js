export const SOUND_LIBRARY = [
  { id: 'rain', name: 'Soft rain', icon: '☂', category: 'weather', description: 'Gentle rainfall on a quiet evening.' },
  { id: 'heavy-rain', name: 'Heavy rain', icon: '🌧', category: 'weather', description: 'A fuller, steady wash of rainfall.' },
  { id: 'rain-window', name: 'Rain on glass', icon: '▥', category: 'weather', description: 'Soft, bright droplets against a window.' },
  { id: 'thunder', name: 'Distant thunder', icon: 'ϟ', category: 'weather', description: 'Low rolling rumbles in the distance.' },
  { id: 'stream', name: 'Forest stream', icon: '≈', category: 'nature', description: 'A smooth, flowing water texture.' },
  { id: 'waterfall', name: 'Waterfall', icon: '▤', category: 'nature', description: 'Broad rushing water with a soft edge.' },
  { id: 'ocean', name: 'Ocean waves', icon: '🌊', category: 'nature', description: 'Slow, rolling surf and coastal air.' },
  { id: 'wind', name: 'Tree-top wind', icon: '〰', category: 'nature', description: 'Air moving softly through the trees.' },
  { id: 'forest', name: 'Forest ambience', icon: '♧', category: 'nature', description: 'A leafy hush with distant bird calls.' },
  { id: 'birds', name: 'Morning birds', icon: '♬', category: 'nature', description: 'Small, gentle synthesized bird calls.' },
  { id: 'insects', name: 'Night insects', icon: '✳', category: 'nature', description: 'A soft evening chorus.' },
  { id: 'fire', name: 'Fireplace', icon: '♨', category: 'ambience', description: 'Low warmth with quiet crackle textures.' },
  { id: 'white', name: 'White noise', icon: '▥', category: 'noise', description: 'Even broadband noise.' },
  { id: 'pink', name: 'Pink noise', icon: '▧', category: 'noise', description: 'A softer, balanced noise spectrum.' },
  { id: 'brown', name: 'Brown noise', icon: '▨', category: 'noise', description: 'Deep, low-frequency noise.' },
  { id: 'fan', name: 'Quiet fan', icon: '◉', category: 'ambience', description: 'A steady fan-like hum.' },
  { id: 'ac', name: 'Air conditioner', icon: '❉', category: 'ambience', description: 'A smooth mechanical room tone.' },
  { id: 'meditation', name: 'Meditation tone', icon: 'ॐ', category: 'ambience', description: 'A slow, soft tonal drone.' }
];

const CHIMES = {
  'soft-bell': [ [660, .16, .33], [880, .16, .55] ],
  'double-bell': [ [740, .15, .25], [740, .15, .65] ],
  'digital-beep': [ [880, .09, .08], [880, .09, .3], [880, .09, .52] ],
  'soft-chime': [ [523.25, .28, .02], [659.25, .34, .24], [783.99, .45, .52] ],
  'wooden-tap': [ [210, .12, .02], [180, .12, .28] ],
  'gentle-ding': [ [988, .35, .02] ],
  'classic-clock': [ [880, .12, .02], [660, .12, .24], [880, .12, .48], [660, .12, .72] ],
  'triple-beep': [ [740, .08, .02], [740, .08, .2], [740, .08, .38] ],
  'soft-piano': [ [523.25, .7, .02] ],
  notification: [ [784, .12, .02], [1046.5, .25, .2] ]
};

export class AudioManager {
  constructor(getSettings, onChange = () => {}) {
    this.getSettings = getSettings;
    this.onChange = onChange;
    this.context = null;
    this.master = null;
    this.alarmBus = null;
    this.noiseBuffer = null;
    this.tracks = new Map();
    this.masterVolume = 70;
    this.alarmSourceNodes = [];
    this.alarmLoop = false;
  }

  async unlock() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('Web Audio API is not supported in this browser.');
    if (!this.context) {
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = this.masterVolume / 100;
      this.master.connect(this.context.destination);
      this.alarmBus = this.context.createGain();
      this.alarmBus.gain.value = (this.getSettings()?.alarm?.volume ?? 70) / 100;
      this.alarmBus.connect(this.context.destination);
      this.noiseBuffer = this.#makeNoiseBuffer();
    }
    if (this.context.state === 'suspended') await this.context.resume();
    return this.context;
  }

  #makeNoiseBuffer() {
    const sampleRate = this.context.sampleRate;
    const length = sampleRate * 3;
    const buffer = this.context.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setMaster(value) {
    this.masterVolume = Math.max(0, Math.min(100, Number(value) || 0));
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.masterVolume / 100, this.context.currentTime, .06);
  }

  setAlarmVolume(value) {
    if (this.alarmBus && this.context) this.alarmBus.gain.setTargetAtTime(Math.max(0, Math.min(100, Number(value) || 0)) / 100, this.context.currentTime, .04);
  }

  getActive() { return [...this.tracks.keys()]; }
  isPlaying(id) { return this.tracks.has(id); }

  async toggle(id, volume = 65) {
    if (this.tracks.has(id)) { this.stop(id); return false; }
    await this.start(id, volume);
    return true;
  }

  async start(id, volume = 65) {
    const definition = SOUND_LIBRARY.find(sound => sound.id === id);
    if (!definition) throw new Error('Unknown ambient sound.');
    await this.unlock();
    if (this.tracks.has(id)) return;
    const ctx = this.context;
    const output = ctx.createGain();
    output.gain.value = 0;
    output.connect(this.master);
    const track = { id, output, sources: [], nodes: [output], intervals: [], timers: [], volume: Math.max(0, Math.min(100, volume)), stopped: false };
    this.tracks.set(id, track);
    this.#buildSound(track);
    const target = this.#levelFor(volume, id);
    output.gain.setTargetAtTime(target, ctx.currentTime, .85);
    this.onChange(this.getActive());
  }

  #levelFor(volume, id) {
    const base = { rain: .38, 'heavy-rain': .42, 'rain-window': .32, thunder: .36, stream: .35, waterfall: .4, ocean: .4, wind: .34, forest: .3, birds: .26, insects: .2, fire: .28, white: .23, pink: .28, brown: .34, fan: .25, ac: .2, meditation: .23 };
    return (base[id] ?? .3) * (Math.max(0, Math.min(100, Number(volume))) / 100);
  }

  #buildSound(track) {
    const ctx = this.context;
    const id = track.id;
    const noise = () => {
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      track.sources.push(source);
      return source;
    };
    const filter = (type, frequency, q = .7) => {
      const node = ctx.createBiquadFilter();
      node.type = type; node.frequency.value = frequency; node.Q.value = q;
      track.nodes.push(node); return node;
    };
    const gain = value => {
      const node = ctx.createGain(); node.gain.value = value;
      track.nodes.push(node); return node;
    };
    const connectNoise = (chain, gainValue = 1) => {
      const src = noise();
      let previous = src;
      for (const node of chain) { previous.connect(node); previous = node; }
      const amp = gain(gainValue); previous.connect(amp); amp.connect(track.output);
      src.start();
      return amp;
    };
    const lfo = (param, frequency, depth, offset = 0) => {
      const oscillator = ctx.createOscillator();
      const level = ctx.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = frequency; level.gain.value = depth;
      oscillator.connect(level); level.connect(param); oscillator.start();
      track.sources.push(oscillator); track.nodes.push(level);
      if (offset) param.value = offset;
    };
    const drone = (frequency, type = 'sine', volume = .08, detune = 0) => {
      const oscillator = ctx.createOscillator(); const amp = gain(volume);
      oscillator.type = type; oscillator.frequency.value = frequency; oscillator.detune.value = detune;
      oscillator.connect(amp); amp.connect(track.output); oscillator.start(); track.sources.push(oscillator);
    };
    switch (id) {
      case 'rain': connectNoise([filter('lowpass', 4200), filter('bandpass', 1250, .55)], .62); lfo(track.output.gain, .18, .035, .3); break;
      case 'heavy-rain': connectNoise([filter('lowpass', 6500), filter('highpass', 180)], .8); lfo(track.output.gain, .12, .045, .38); break;
      case 'rain-window': connectNoise([filter('highpass', 900), filter('bandpass', 2800, .8)], .42); lfo(track.output.gain, .3, .03, .26); this.#scheduleDrops(track, 2.8, 520, .03); break;
      case 'thunder': connectNoise([filter('lowpass', 180), filter('lowshelf', 90)], .72); lfo(track.output.gain, .045, .09, .2); break;
      case 'stream': connectNoise([filter('highpass', 260), filter('lowpass', 4300), filter('bandpass', 1200, .4)], .58); lfo(track.output.gain, .23, .045, .32); break;
      case 'waterfall': connectNoise([filter('lowpass', 5200), filter('highpass', 140)], .8); lfo(track.output.gain, .075, .035, .35); break;
      case 'ocean': connectNoise([filter('lowpass', 1200), filter('highpass', 65)], .85); lfo(track.output.gain, .08, .24, .5); break;
      case 'wind': connectNoise([filter('lowpass', 600), filter('highpass', 45)], .56); lfo(track.output.gain, .07, .22, .34); break;
      case 'forest': connectNoise([filter('lowpass', 2400), filter('highpass', 700)], .27); this.#scheduleBirds(track, 5.5); break;
      case 'birds': this.#scheduleBirds(track, 2.6); connectNoise([filter('lowpass', 1400)], .08); break;
      case 'insects': drone(4100, 'sine', .012); drone(4300, 'sine', .009, 8); lfo(track.output.gain, 4.3, .08, .12); connectNoise([filter('bandpass', 3900, 2.5)], .18); break;
      case 'fire': connectNoise([filter('lowpass', 950), filter('highpass', 90)], .42); this.#scheduleCrackle(track); break;
      case 'white': connectNoise([], .48); break;
      case 'pink': connectNoise([filter('lowpass', 2800), filter('highpass', 90)], .48); break;
      case 'brown': connectNoise([filter('lowpass', 330), filter('lowshelf', 120)], .68); break;
      case 'fan': drone(59, 'sine', .08); drone(118, 'sine', .014); connectNoise([filter('lowpass', 700), filter('highpass', 120)], .2); break;
      case 'ac': drone(60, 'sine', .04); connectNoise([filter('lowpass', 1500), filter('highpass', 160)], .25); lfo(track.output.gain, .25, .025, .2); break;
      case 'meditation': drone(174.61, 'sine', .09); drone(261.63, 'sine', .025); drone(349.23, 'sine', .012); lfo(track.output.gain, .07, .05, .22); break;
      default: connectNoise([filter('lowpass', 2000)], .25);
    }
  }

  #scheduleDrops(track, interval, frequency, volume) {
    const createDrop = () => {
      if (track.stopped || !this.context) return;
      const ctx = this.context; const osc = ctx.createOscillator(); const amp = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(frequency + Math.random() * 500, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180 + Math.random() * 120, ctx.currentTime + .08);
      amp.gain.setValueAtTime(.0001, ctx.currentTime); amp.gain.exponentialRampToValueAtTime(volume * (.5 + Math.random()), ctx.currentTime + .008); amp.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .11);
      osc.connect(amp); amp.connect(track.output); osc.start(); osc.stop(ctx.currentTime + .12); track.sources.push(osc); track.nodes.push(amp);
    };
    const handle = setInterval(createDrop, interval * 1000 * (.6 + Math.random() * .8)); track.intervals.push(handle);
  }

  #scheduleBirds(track, interval) {
    const chirp = () => {
      if (track.stopped || !this.context) return;
      const ctx = this.context; const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i += 1) {
        const start = ctx.currentTime + i * (.075 + Math.random() * .05);
        const osc = ctx.createOscillator(); const amp = ctx.createGain();
        const base = 1500 + Math.random() * 1900;
        osc.type = 'sine'; osc.frequency.setValueAtTime(base, start); osc.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * .35), start + .07); osc.frequency.exponentialRampToValueAtTime(base * .82, start + .17);
        amp.gain.setValueAtTime(.0001, start); amp.gain.exponentialRampToValueAtTime(.035 + Math.random() * .025, start + .02); amp.gain.exponentialRampToValueAtTime(.0001, start + .2);
        osc.connect(amp); amp.connect(track.output); osc.start(start); osc.stop(start + .22); track.sources.push(osc); track.nodes.push(amp);
      }
    };
    chirp(); const handle = setInterval(chirp, interval * 1000 * (.65 + Math.random() * .8)); track.intervals.push(handle);
  }

  #scheduleCrackle(track) {
    const crackle = () => {
      if (track.stopped || !this.context) return;
      const ctx = this.context; const src = ctx.createBufferSource(); const amp = ctx.createGain();
      src.buffer = this.noiseBuffer;
      const start = ctx.currentTime; const duration = .018 + Math.random() * .05;
      const band = ctx.createBiquadFilter(); band.type = 'highpass'; band.frequency.value = 900 + Math.random() * 2600;
      amp.gain.setValueAtTime(.0001, start); amp.gain.exponentialRampToValueAtTime(.025 + Math.random() * .04, start + .004); amp.gain.exponentialRampToValueAtTime(.0001, start + duration);
      src.connect(band); band.connect(amp); amp.connect(track.output); src.start(start); src.stop(start + duration + .005);
      track.sources.push(src); track.nodes.push(amp, band);
    };
    const handle = setInterval(crackle, 140 + Math.random() * 390); track.intervals.push(handle);
  }

  setVolume(id, volume) {
    const track = this.tracks.get(id);
    if (!track || !this.context) return;
    track.volume = Math.max(0, Math.min(100, Number(volume) || 0));
    track.output.gain.setTargetAtTime(this.#levelFor(track.volume, id), this.context.currentTime, .08);
  }

  fadeOut(id, duration = .7) {
    const track = this.tracks.get(id);
    if (!track || !this.context) return;
    track.output.gain.cancelScheduledValues(this.context.currentTime);
    track.output.gain.setTargetAtTime(0, this.context.currentTime, Math.max(.03, duration / 4));
    const timeout = setTimeout(() => this.#destroyTrack(id), duration * 1000 + 150);
    track.timers.push(timeout);
  }

  stop(id) {
    const track = this.tracks.get(id);
    if (!track || track.stopped) return;
    track.stopped = true;
    if (this.context) {
      track.output.gain.cancelScheduledValues(this.context.currentTime);
      track.output.gain.setTargetAtTime(0, this.context.currentTime, .08);
    }
    setTimeout(() => this.#destroyTrack(id), 350);
  }

  #destroyTrack(id) {
    const track = this.tracks.get(id);
    if (!track) return;
    track.stopped = true;
    track.intervals.forEach(clearInterval);
    track.timers.forEach(clearTimeout);
    for (const source of track.sources) { try { source.stop(); } catch { /* already stopped */ } }
    for (const node of [...track.nodes, track.output]) { try { node.disconnect(); } catch { /* already disconnected */ } }
    this.tracks.delete(id);
    this.onChange(this.getActive());
  }

  stopAll() { for (const id of this.getActive()) this.stop(id); }

  async playChime(type = 'soft-bell', { volume, repeat = 1, gap = 650, loop = false, internalLoop = false } = {}) {
    await this.unlock();
    if (internalLoop) this.#clearChimeNodes();
    else { this.stopChime(); this.alarmLoop = Boolean(loop); }
    const ctx = this.context;
    const pattern = CHIMES[type] || CHIMES['soft-bell'];
    const output = ctx.createGain(); output.gain.value = Math.max(0, Math.min(100, volume ?? this.getSettings()?.alarm?.volume ?? 70)) / 100;
    output.connect(this.alarmBus);
    const repeats = Math.max(1, Math.min(8, Number(repeat) || 1));
    for (let repeatIndex = 0; repeatIndex < repeats; repeatIndex += 1) {
      const baseOffset = repeatIndex * (gap / 1000 + .9);
      for (const [frequency, duration, offset] of pattern) {
        const start = ctx.currentTime + baseOffset + offset;
        const oscillator = ctx.createOscillator(); const envelope = ctx.createGain();
        oscillator.type = type === 'wooden-tap' ? 'triangle' : type === 'digital-beep' || type === 'triple-beep' ? 'square' : 'sine';
        oscillator.frequency.setValueAtTime(frequency, start);
        envelope.gain.setValueAtTime(.0001, start);
        envelope.gain.exponentialRampToValueAtTime(type === 'wooden-tap' ? .13 : .2, start + .012);
        envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
        oscillator.connect(envelope); envelope.connect(output);
        oscillator.start(start); oscillator.stop(start + duration + .05);
        this.alarmSourceNodes.push(oscillator, envelope);
      }
    }
    const endTime = Math.max(...pattern.map(item => item[2] + item[1])) * 1000 + repeats * (gap + 900) + 500;
    this.alarmSourceNodes.push(output);
    this.alarmStopTimer = setTimeout(() => {
      if (this.alarmLoop) this.playChime(type, { volume, repeat: 1, gap, loop: true, internalLoop: true });
      else this.stopChime();
    }, endTime);
  }

  #clearChimeNodes() {
    if (this.alarmStopTimer) clearTimeout(this.alarmStopTimer);
    this.alarmStopTimer = null;
    for (const node of this.alarmSourceNodes) {
      try { if (node.stop) node.stop(); } catch { /* already stopped */ }
      try { node.disconnect(); } catch { /* ignored */ }
    }
    this.alarmSourceNodes = [];
  }

  stopChime() {
    this.alarmLoop = false;
    this.#clearChimeNodes();
  }

  destroy() {
    this.stopAll(); this.stopChime();
    if (this.context) { this.context.close().catch(() => {}); this.context = null; }
  }
}
