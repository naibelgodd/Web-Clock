function parseYouTubeInput(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Paste a YouTube video or playlist link.');
  const isBareId = /^[A-Za-z0-9_-]{11}$/.test(raw);
  if (isBareId) return { id: raw, kind: 'video', url: `https://www.youtube.com/watch?v=${raw}` };
  const isBarePlaylist = /^(PL|UU|LL|FL|RD|OL|TL|WL|HL)[A-Za-z0-9_-]{8,}$/.test(raw);
  if (isBarePlaylist) return { id: raw, kind: 'playlist', url: `https://www.youtube.com/playlist?list=${raw}` };
  let url;
  try { url = new URL(raw); } catch { throw new Error('That link does not look like a valid YouTube URL.'); }
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '').replace(/^music\./, '');
  if (host === 'youtu.be') {
    const video = url.pathname.split('/').filter(Boolean)[0];
    if (!video) throw new Error('Could not find a video ID in that link.');
    return { id: video, kind: 'video', url: `https://www.youtube.com/watch?v=${video}` };
  }
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') throw new Error('Only YouTube links are supported.');
  const list = url.searchParams.get('list');
  if (list) return { id: list, kind: 'playlist', url: `https://www.youtube.com/playlist?list=${list}` };
  const video = url.searchParams.get('v') || url.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
  if (video) return { id: video, kind: 'video', url: `https://www.youtube.com/watch?v=${video}` };
  throw new Error('No video or playlist ID was found in this YouTube link.');
}

export class YouTubeManager {
  constructor({ onStatus = () => {}, onVideo = () => {}, onError = () => {} } = {}) {
    this.onStatus = onStatus;
    this.onVideo = onVideo;
    this.onError = onError;
    this.player = null;
    this.ready = false;
    this.apiReady = false;
    this.pendingAction = null;
    this.currentItem = null;
    this.currentUrl = '';
    this.volume = 55;
    this.muted = false;
    this.showing = true;
    this.apiPromise = null;
  }

  async init() {
    await this.waitForAPI();
    if (this.player) return;
    this.player = new window.YT.Player('youtubePlayer', {
      width: '100%', height: '100%',
      playerVars: { autoplay: 0, controls: 0, playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, enablejsapi: 1 },
      events: {
        onReady: event => {
          this.ready = true;
          event.target.setVolume(this.volume);
          this.onStatus('PLAYER READY');
          if (this.pendingAction) { const action = this.pendingAction; this.pendingAction = null; action(); }
        },
        onStateChange: event => this.#stateChanged(event),
        onError: event => this.#handleError(event.data)
      }
    });
  }

  waitForAPI() {
    if (window.YT?.Player) return Promise.resolve();
    if (this.apiPromise) return this.apiPromise;
    this.apiPromise = new Promise((resolve, reject) => {
      let settled = false;
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previous === 'function') previous();
        if (!settled) { settled = true; resolve(); }
      };
      const started = Date.now();
      const poll = setInterval(() => {
        if (window.YT?.Player && !settled) { settled = true; clearInterval(poll); resolve(); }
        else if (Date.now() - started > 18000 && !settled) { settled = true; clearInterval(poll); reject(new Error('The YouTube player API could not be loaded. Check your connection or content blockers.')); }
      }, 120);
    });
    return this.apiPromise;
  }

  async load(item) {
    if (!item?.id || !['playlist', 'video'].includes(item.kind)) throw new Error('Invalid YouTube item.');
    this.currentItem = item;
    this.currentUrl = item.url;
    this.onStatus('LOADING');
    document.getElementById('youtubePlaceholder')?.classList.add('hidden');
    await this.init();
    const action = () => {
      if (!this.player) return;
      if (item.kind === 'playlist') this.player.loadPlaylist({ list: item.id, listType: 'playlist', index: 0, suggestedQuality: 'small' });
      else this.player.loadVideoById({ videoId: item.id });
      this.onVideo({ title: item.title || (item.kind === 'playlist' ? 'YouTube playlist' : 'YouTube video'), subtitle: item.kind === 'playlist' ? 'Playlist' : 'Single video', url: item.url });
    };
    if (this.ready) action(); else this.pendingAction = action;
  }

  async addInput(input) {
    const parsed = parseYouTubeInput(input);
    const item = { ...parsed, title: parsed.kind === 'playlist' ? 'YouTube playlist' : 'YouTube video', addedAt: Date.now() };
    await this.load(item);
    return item;
  }

  #stateChanged(event) {
    const state = event.data;
    const states = window.YT.PlayerState;
    if (state === states.PLAYING) {
      this.onStatus('NOW PLAYING');
      const data = this.player?.getVideoData?.() || {};
      const playlist = this.player?.getPlaylist?.() || [];
      this.onVideo({ title: data.title || this.currentItem?.title || 'Now playing', subtitle: data.author || (playlist.length ? `Playlist · ${playlist.length} videos` : 'YouTube'), url: this.getCurrentUrl() });
    } else if (state === states.PAUSED) this.onStatus('PAUSED');
    else if (state === states.ENDED) this.onStatus('ENDED');
    else if (state === states.BUFFERING) this.onStatus('BUFFERING');
    else if (state === states.CUED) this.onStatus('READY TO PLAY');
  }

  #handleError(code) {
    const messages = {
      2: 'Invalid video or playlist parameter.',
      5: 'The video cannot be played in this HTML5 player.',
      100: 'This video was removed or is private.',
      101: 'The owner does not allow this video to be embedded.',
      150: 'The owner does not allow this video to be embedded.'
    };
    const message = messages[code] || `YouTube player error (${code}).`;
    this.onStatus('PLAYBACK ERROR');
    this.onError(message);
  }

  play() { if (this.ready) this.player.playVideo(); }
  pause() { if (this.ready) this.player.pauseVideo(); }
  togglePlay() {
    if (!this.ready) return;
    const state = this.player.getPlayerState();
    if (state === window.YT.PlayerState.PLAYING || state === window.YT.PlayerState.BUFFERING) this.pause();
    else this.play();
  }
  next() { if (this.ready) this.player.nextVideo(); }
  previous() { if (this.ready) this.player.previousVideo(); }
  setVolume(value) { this.volume = Math.max(0, Math.min(100, Number(value) || 0)); if (this.ready) this.player.setVolume(this.volume); }
  toggleMute() {
    if (!this.ready) return;
    if (this.player.isMuted()) this.player.unMute(); else this.player.mute();
    this.muted = this.player.isMuted();
    return this.muted;
  }
  getCurrentUrl() {
    if (this.ready) {
      const videoId = this.player.getVideoData?.()?.video_id;
      if (videoId) return `https://www.youtube.com/watch?v=${videoId}`;
    }
    return this.currentUrl;
  }
  getProgress() {
    if (!this.ready) return { current: 0, duration: 0 };
    return { current: this.player.getCurrentTime?.() || 0, duration: this.player.getDuration?.() || 0 };
  }
  hide(show) {
    this.showing = Boolean(show);
    const frame = document.querySelector('.youtube-frame-wrap');
    if (frame) frame.style.height = this.showing ? '' : '0px';
    const button = document.getElementById('youtubeShowHide');
    if (button) button.innerHTML = this.showing ? 'Hide player <span>⌄</span>' : 'Show player <span>⌃</span>';
  }
  destroy() {
    try { this.player?.destroy(); } catch { /* ignored */ }
    this.player = null; this.ready = false;
  }
}

export { parseYouTubeInput };
