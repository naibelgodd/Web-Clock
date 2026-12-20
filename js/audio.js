export const SOUND_LIBRARY = [
  { id: 'rain', name: 'Mưa nhẹ', icon: '☂', category: 'weather', description: 'Tiếng mưa rơi êm dịu trong buổi tối yên tĩnh.' },
  { id: 'heavy-rain', name: 'Mưa lớn', icon: '🌧', category: 'weather', description: 'Tiếng mưa đều và dày, được làm dịu để dễ nghe.' },
  { id: 'rain-window', name: 'Mưa trên cửa kính', icon: '▥', category: 'weather', description: 'Những giọt mưa nhỏ khẽ chạm vào mặt kính.' },
  { id: 'thunder', name: 'Sấm từ xa', icon: 'ϟ', category: 'weather', description: 'Tiếng sấm trầm vang vọng từ xa.' },
  { id: 'stream', name: 'Suối chảy', icon: '≈', category: 'nature', description: 'Dòng nước róc rách nhẹ nhàng.' },
  { id: 'waterfall', name: 'Thác nước', icon: '▤', category: 'nature', description: 'Âm thanh dòng nước đổ liên tục, không quá gắt.' },
  { id: 'ocean', name: 'Sóng biển', icon: '🌊', category: 'nature', description: 'Từng đợt sóng chậm rãi vỗ vào bờ.' },
  { id: 'wind', name: 'Gió qua tán cây', icon: '〰', category: 'nature', description: 'Làn gió nhẹ luồn qua những tán lá.' },
  { id: 'forest', name: 'Không gian rừng', icon: '♧', category: 'nature', description: 'Không khí rừng yên tĩnh cùng tiếng chim xa xa.' },
  { id: 'birds', name: 'Chim hót buổi sáng', icon: '♬', category: 'nature', description: 'Tiếng chim líu lo được mô phỏng nhẹ nhàng.' },
  { id: 'insects', name: 'Côn trùng ban đêm', icon: '✳', category: 'nature', description: 'Âm thanh nền yên ả của đêm hè.' },
  { id: 'fire', name: 'Lò sưởi', icon: '♨', category: 'ambience', description: 'Tiếng lửa tí tách nhỏ và ấm áp.' },
  { id: 'white', name: 'Nhiễu trắng', icon: '▥', category: 'noise', description: 'Âm thanh nhiễu đều trên nhiều dải tần.' },
  { id: 'pink', name: 'Nhiễu hồng', icon: '▧', category: 'noise', description: 'Âm thanh nền cân bằng, dịu hơn nhiễu trắng.' },
  { id: 'brown', name: 'Nhiễu nâu', icon: '▨', category: 'noise', description: 'Âm thanh trầm, sâu và ít âm cao.' },
  { id: 'fan', name: 'Quạt chạy êm', icon: '◉', category: 'ambience', description: 'Tiếng quạt đều và nhỏ.' },
  { id: 'ac', name: 'Máy điều hòa', icon: '❉', category: 'ambience', description: 'Âm nền máy điều hòa êm dịu.' },
  { id: 'meditation', name: 'Âm thanh thiền', icon: 'ॐ', category: 'ambience', description: 'Âm ngân trầm, chậm và nhẹ nhàng.' }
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
    this.whiteNoiseBuffer = null;
    this.compressor = null;
    this.tracks = new Map();
    this.masterVolume = 48;
    this.alarmSourceNodes = [];
    this.alarmLoop = false;
  }

  async unlock() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('Trình duyệt này không hỗ trợ Web Audio API.');
    if (!this.context) {
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = this.masterVolume / 100;
      this.compressor = this.context.createDynamicsCompressor();
      this.compressor.threshold.value = -26;
      this.compressor.knee.value = 24;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.012;
      this.compressor.release.value = 0.28;
      this.master.connect(this.compressor);
      this.compressor.connect(this.context.destination);
      this.alarmBus = this.context.createGain();
      this.alarmBus.gain.value = (this.getSettings()?.alarm?.volume ?? 70) / 100;
      this.alarmBus.connect(this.context.destination);
      this.noiseBuffer = this.#makeNoiseBuffer('pink');
      this.whiteNoiseBuffer = this.#makeNoiseBuffer('white');
    }
    if (this.context.state === 'suspended') await this.context.resume();
    return this.context;
  }

  #makeNoiseBuffer(color = 'pink') {
    const sampleRate = this.context.sampleRate;
    const length = sampleRate * 8;
    const buffer = this.context.createBuffer(2, length, sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let peak = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        let sample = white;
        if (color === 'pink') {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        }
        data[i] = sample;
        peak = Math.max(peak, Math.abs(sample));
      }
      const scale = color === 'pink' ? Math.min(1.35, 0.16 / Math.max(0.001, peak)) : 0.28;
      const edge = Math.floor(sampleRate * 0.035);
      for (let i = 0; i < length; i += 1) {
        const fade = Math.min(1, i / edge, (length - 1 - i) / edge);
        data[i] *= scale * Math.max(0, fade);
      }
    }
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
    if (!definition) throw new Error('Không tìm thấy âm thanh thư giãn này.');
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
    const base = {
      rain: .105, 'heavy-rain': .12, 'rain-window': .095, thunder: .075,
      stream: .11, waterfall: .13, ocean: .12, wind: .09, forest: .085,
      birds: .075, insects: .045, fire: .065, white: .055, pink: .07,
      brown: .085, fan: .065, ac: .055, meditation: .075
    };
    return (base[id] ?? .12) * (Math.max(0, Math.min(100, Number(volume))) / 100);
  }

  #buildSound(track) {
    const ctx = this.context;
    const id = track.id;
    const noise = () => {
      const source = ctx.createBufferSource();
      source.buffer = id === 'white' ? this.whiteNoiseBuffer : this.noiseBuffer;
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
      case 'rain': connectNoise([filter('lowpass', 1500), filter('highpass', 95)], .19); lfo(track.output.gain, .075, .012, .12); break;
      case 'heavy-rain': connectNoise([filter('lowpass', 1850), filter('highpass', 85)], .23); lfo(track.output.gain, .06, .016, .14); break;
      case 'rain-window': connectNoise([filter('lowpass', 1650), filter('highpass', 110)], .16); lfo(track.output.gain, .09, .01, .10); this.#scheduleDrops(track, 4.8, 420, .004); break;
      case 'thunder': connectNoise([filter('lowpass', 155), filter('lowshelf', 80)], .24); lfo(track.output.gain, .028, .035, .12); break;
      case 'stream': connectNoise([filter('lowpass', 1250), filter('highpass', 100)], .19); lfo(track.output.gain, .085, .018, .12); break;
      case 'waterfall': connectNoise([filter('lowpass', 1750), filter('highpass', 75)], .23); lfo(track.output.gain, .04, .012, .13); break;
      case 'ocean': connectNoise([filter('lowpass', 650), filter('highpass', 42)], .22); lfo(track.output.gain, .035, .045, .12); break;
      case 'wind': connectNoise([filter('lowpass', 360), filter('highpass', 38)], .16); lfo(track.output.gain, .025, .04, .10); break;
      case 'forest': connectNoise([filter('lowpass', 900), filter('highpass', 90)], .12); this.#scheduleBirds(track, 9.5); break;
      case 'birds': this.#scheduleBirds(track, 6.2); connectNoise([filter('lowpass', 700)], .022); break;
      case 'insects': drone(2100, 'sine', .0025); drone(2180, 'sine', .002, 5); lfo(track.output.gain, .75, .012, .05); connectNoise([filter('lowpass', 2300), filter('highpass', 1450)], .022); break;
      case 'fire': connectNoise([filter('lowpass', 420), filter('highpass', 55)], .14); break;
      case 'white': connectNoise([filter('lowpass', 2400)], .075); break;
      case 'pink': connectNoise([filter('lowpass', 1800), filter('highpass', 55)], .10); break;
      case 'brown': connectNoise([filter('lowpass', 180), filter('lowshelf', 90)], .14); break;
      case 'fan': drone(58, 'sine', .020); drone(116, 'sine', .004); connectNoise([filter('lowpass', 420), filter('highpass', 70)], .075); break;
      case 'ac': drone(60, 'sine', .014); connectNoise([filter('lowpass', 650), filter('highpass', 75)], .08); lfo(track.output.gain, .08, .008, .07); break;
      case 'meditation': drone(174.61, 'sine', .018); drone(261.63, 'sine', .006); drone(349.23, 'sine', .002); lfo(track.output.gain, .018, .01, .075); break;
      default: connectNoise([filter('lowpass', 2000)], .25);
    }
  }

  #scheduleDrops(track, interval, frequency, volume) {
    const createDrop = () => {
      if (track.stopped || !this.context) return;
      const ctx = this.context; const osc = ctx.createOscillator(); const amp = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(frequency + Math.random() * 220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(260 + Math.random() * 90, ctx.currentTime + .18);
      amp.gain.setValueAtTime(.0001, ctx.currentTime); amp.gain.exponentialRampToValueAtTime(volume * (.25 + Math.random() * .15), ctx.currentTime + .035); amp.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .34);
      osc.connect(amp); amp.connect(track.output); osc.start(); osc.stop(ctx.currentTime + .36); track.sources.push(osc); track.nodes.push(amp);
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
        const base = 1250 + Math.random() * 1300;
        osc.type = 'sine'; osc.frequency.setValueAtTime(base, start); osc.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * .35), start + .07); osc.frequency.exponentialRampToValueAtTime(base * .82, start + .17);
        amp.gain.setValueAtTime(.0001, start); amp.gain.exponentialRampToValueAtTime(.012 + Math.random() * .008, start + .025); amp.gain.exponentialRampToValueAtTime(.0001, start + .2);
        osc.connect(amp); amp.connect(track.output); osc.start(start); osc.stop(start + .22); track.sources.push(osc); track.nodes.push(amp);
      }
    };
    chirp(); const handle = setInterval(chirp, interval * 1000 * (.65 + Math.random() * .8)); track.intervals.push(handle);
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
    if (this.context) { this.context.close().catch(() => {}); this.context = null; this.compressor = null; }
  }
}
