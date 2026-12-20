export const BACKGROUNDS = [
  { id: 'forest', name: 'Forest hush', category: 'Nature', file: 'forest.svg' },
  { id: 'mountain', name: 'Mountain air', category: 'Nature', file: 'mountain.svg' },
  { id: 'ocean', name: 'Blue stillness', category: 'Nature', file: 'ocean.svg' },
  { id: 'field', name: 'Open meadow', category: 'Nature', file: 'field.svg' },
  { id: 'mist', name: 'Misty valley', category: 'Atmosphere', file: 'mist.svg' },
  { id: 'sunset', name: 'Golden hour', category: 'Time of day', file: 'sunset.svg' },
  { id: 'starry', name: 'Starry quiet', category: 'Time of day', file: 'starry.svg' },
  { id: 'rain', name: 'Rain on glass', category: 'Weather', file: 'rain.svg' }
];

export class BackgroundManager {
  constructor(storage) {
    this.storage = storage;
    this.customUrls = new Map();
    this.parallaxHandler = null;
    this.current = null;
  }

  async init() {
    const images = await this.storage.getAssets('background');
    for (const asset of images) this.customUrls.set(asset.id, URL.createObjectURL(asset.blob));
  }

  getSource(id) {
    const custom = this.customUrls.get(id);
    if (custom) return custom;
    const scene = BACKGROUNDS.find(item => item.id === id) || BACKGROUNDS[0];
    return new URL(`../backgrounds/${scene.file}`, import.meta.url).href;
  }

  apply(settings, profileName = 'Guest') {
    const wash = document.getElementById('backgroundWash');
    if (!wash) return;
    const currentHour = new Date().getHours();
    const id = settings.auto && (currentHour >= 19 || currentHour < 6) ? settings.nightId : settings.id;
    this.current = id;
    const source = this.getSource(id);
    const shade = Math.max(0, Math.min(0.8, Number(settings.overlay || 0) / 100));
    wash.style.backgroundImage = `linear-gradient(rgba(4,9,8,${shade}), rgba(4,9,8,${shade})), url("${source}")`;
    wash.style.filter = `brightness(${Number(settings.brightness || 100) / 100}) contrast(${Number(settings.contrast || 100) / 100}) saturate(${Number(settings.saturation || 100) / 100}) blur(${Number(settings.blur || 0)}px)`;
    wash.style.transform = 'scale(1.025)';
    const motion = Number(settings.motion || 0);
    wash.style.animation = motion > 0 && !document.body.classList.contains('reduced-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? `landscapeDrift ${Math.max(35, 120 - motion * 2)}s ease-in-out infinite alternate` : 'none';
    wash.classList.toggle('parallax-active', Boolean(settings.parallax) && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.setParallax(Boolean(settings.parallax));
    this.setWeather(Boolean(settings.weather), id);
    document.documentElement.style.setProperty('--scene-name', `'${id}'`);
    const hero = document.getElementById('homeHero');
    if (hero && !String(id).startsWith('upload-')) hero.style.backgroundImage = `linear-gradient(130deg,rgba(21,38,33,.56),rgba(16,25,26,.12) 55%,rgba(13,20,22,.5)),url("${source}")`;
    if (hero && String(id).startsWith('upload-')) hero.style.backgroundImage = `linear-gradient(130deg,rgba(21,38,33,.56),rgba(16,25,26,.12) 55%,rgba(13,20,22,.5)),url("${source}")`;
    const subtitle = document.getElementById('timezoneLabel');
    if (subtitle) subtitle.textContent = 'YOUR LOCAL TIME · YOUR SPACE';
  }

  setParallax(enabled) {
    if (this.parallaxHandler) window.removeEventListener('pointermove', this.parallaxHandler);
    this.parallaxHandler = null;
    if (!enabled) {
      document.getElementById('backgroundWash')?.style.removeProperty('background-position');
      return;
    }
    let last = 0;
    this.parallaxHandler = event => {
      const now = performance.now();
      if (now - last < 45) return;
      last = now;
      const x = (event.clientX / Math.max(1, innerWidth) - .5) * 1.3;
      const y = (event.clientY / Math.max(1, innerHeight) - .5) * 1.3;
      const wash = document.getElementById('backgroundWash');
      if (wash) wash.style.backgroundPosition = `calc(50% + ${x * 11}px) calc(50% + ${y * 11}px), center`;
    };
    window.addEventListener('pointermove', this.parallaxHandler, { passive: true });
  }

  setWeather(enabled, backgroundId) {
    const layer = document.getElementById('weatherLayer');
    if (!layer) return;
    layer.innerHTML = '';
    if (!enabled || document.body.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const type = backgroundId === 'rain' ? 'rain' : backgroundId === 'starry' ? 'stars' : 'dust';
    const count = type === 'rain' ? 46 : 28;
    for (let i = 0; i < count; i += 1) {
      const particle = document.createElement('i');
      particle.className = `weather-particle ${type}`;
      particle.style.left = `${Math.random() * 100}%`;
      particle.style.animationDelay = `${-Math.random() * 20}s`;
      particle.style.animationDuration = `${type === 'rain' ? 1.2 + Math.random() * 1.5 : 9 + Math.random() * 14}s`;
      particle.style.opacity = `${.13 + Math.random() * .42}`;
      layer.append(particle);
    }
  }

  async saveUpload(file) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Hãy chọn một định dạng hình ảnh được hỗ trợ.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Ảnh phải có dung lượng nhỏ hơn 12 MB.');
    const id = `upload-${crypto.randomUUID()}`;
    const blob = file.slice(0, file.size, file.type);
    await this.storage.putAsset({ id, type: 'background', name: file.name, mime: file.type, blob });
    const url = URL.createObjectURL(blob);
    this.customUrls.set(id, url);
    return { id, name: file.name, url };
  }

  async removeUpload(id) {
    const url = this.customUrls.get(id);
    if (url) URL.revokeObjectURL(url);
    this.customUrls.delete(id);
    await this.storage.deleteAsset(id);
  }

  destroy() {
    for (const url of this.customUrls.values()) URL.revokeObjectURL(url);
    this.customUrls.clear();
    this.setParallax(false);
  }
}
