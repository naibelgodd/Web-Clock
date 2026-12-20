function parseYouTubeInput(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Hãy dán liên kết video hoặc danh sách phát YouTube.');
  const isBareId = /^[A-Za-z0-9_-]{11}$/.test(raw);
  if (isBareId) return { id: raw, kind: 'video', url: `https://www.youtube.com/watch?v=${raw}` };
  const isBarePlaylist = /^(PL|UU|LL|FL|RD|OL|TL|WL|HL)[A-Za-z0-9_-]{8,}$/.test(raw);
  if (isBarePlaylist) return { id: raw, kind: 'playlist', url: `https://www.youtube.com/playlist?list=${raw}` };
  let url;
  try { url = new URL(raw); } catch { throw new Error('Liên kết này không phải địa chỉ YouTube hợp lệ.'); }
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '').replace(/^music\./, '');
  if (host === 'youtu.be') {
    const video = url.pathname.split('/').filter(Boolean)[0];
    if (!video) throw new Error('Không tìm thấy mã video trong liên kết này.');
    return { id: video, kind: 'video', url: `https://www.youtube.com/watch?v=${video}` };
  }
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') throw new Error('Chỉ hỗ trợ liên kết YouTube.');
  const list = url.searchParams.get('list');
  if (list) return { id: list, kind: 'playlist', url: `https://www.youtube.com/playlist?list=${list}` };
  const video = url.searchParams.get('v') || url.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
  if (video) return { id: video, kind: 'video', url: `https://www.youtube.com/watch?v=${video}` };
  throw new Error('Không tìm thấy mã video hoặc danh sách phát trong liên kết YouTube.');
}

export class YouTubeManager {
  constructor({ onStatus = () => {}, onVideo = () => {}, onError = () => {}, onQueue = () => {}, onMode = () => {} } = {}) {
    this.onStatus = onStatus;
    this.onVideo = onVideo;
    this.onError = onError;
    this.onQueue = onQueue;
    this.onMode = onMode;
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
    this.shuffleEnabled = false;
    this.repeatMode = 'off';
    this.collection = [];
    this.collectionIndex = -1;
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
          this.#notifyQueue();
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
        else if (Date.now() - started > 18000 && !settled) { settled = true; clearInterval(poll); reject(new Error('Không tải được trình phát YouTube API. Hãy kiểm tra kết nối mạng hoặc tiện ích chặn nội dung.')); }
      }, 120);
    });
    return this.apiPromise;
  }

  async load(item) {
    if (!item?.id || !['playlist', 'video'].includes(item.kind)) throw new Error('Mục YouTube không hợp lệ.');
    this.currentItem = item;
    this.currentUrl = item.url;
    this.onStatus('LOADING');
    document.getElementById('youtubePlaceholder')?.classList.add('hidden');
    await this.init();
    const action = () => {
      if (!this.player) return;
      if (item.kind === 'playlist') this.player.loadPlaylist({ list: item.id, listType: 'playlist', index: 0, suggestedQuality: 'small' });
      else this.player.loadVideoById({ videoId: item.id });
      this.collectionIndex = this.collection.findIndex(entry => entry.id === item.id && entry.kind === item.kind);
      try { this.player.setShuffle?.(this.shuffleEnabled); this.player.setLoop?.(this.repeatMode === 'all'); } catch { /* API may not have loaded a playlist yet */ }
      this.#notifyQueue();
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
      this.onStatus('ĐANG PHÁT');
      const data = this.player?.getVideoData?.() || {};
      const playlist = this.player?.getPlaylist?.() || [];
      this.onVideo({ title: data.title || this.currentItem?.title || 'Đang phát', subtitle: data.author || (playlist.length ? `Danh sách phát · ${playlist.length} bài` : 'YouTube'), url: this.getCurrentUrl() });
    } else if (state === states.PAUSED) this.onStatus('ĐÃ TẠM DỪNG');
    else if (state === states.ENDED) {
      this.onStatus('ĐÃ PHÁT XONG');
      if (this.repeatMode === 'one') {
        this.player.seekTo(0, true);
        this.player.playVideo();
      } else if (this.currentItem?.kind === 'video' && this.repeatMode === 'all' && this.collection.length > 0) {
        this.next(true);
      }
    }
    else if (state === states.BUFFERING) this.onStatus('ĐANG TẢI');
    else if (state === states.CUED) {
      this.onStatus('SẴN SÀNG PHÁT');
      if (this.currentItem?.kind === 'playlist') {
        try { this.player?.setShuffle?.(this.shuffleEnabled); this.player?.setLoop?.(this.repeatMode === 'all'); }
        catch { /* playlist controls may not be ready yet */ }
      }
    }
    this.#notifyQueue();
  }

  #handleError(code) {
    const messages = {
      2: 'Thông tin video hoặc danh sách phát không hợp lệ.',
      5: 'Không thể phát video này bằng trình phát HTML5.',
      100: 'Video này đã bị xóa hoặc đang ở chế độ riêng tư.',
      101: 'Chủ sở hữu không cho phép nhúng video này vào website.',
      150: 'Chủ sở hữu không cho phép nhúng video này vào website.'
    };
    const message = messages[code] || `Trình phát YouTube gặp lỗi (${code}).`;
    this.onStatus('LỖI PHÁT');
    this.onError(message);
  }

  #notifyQueue() {
    if (!this.ready || !this.player) return;
    let ids = [];
    try { ids = this.player.getPlaylist?.() || []; } catch { /* ignored */ }
    const current = this.player.getVideoData?.() || {};
    let index = 0;
    if (ids.length) {
      try { index = Math.max(0, this.player.getPlaylistIndex?.() ?? 0); } catch { /* ignored */ }
      this.onQueue({ items: ids.map((id, itemIndex) => ({ id, index: itemIndex, title: itemIndex === index ? current.title || '' : '' })), index, shuffle: this.shuffleEnabled, repeat: this.repeatMode, source: 'youtube' });
      return;
    }
    if (this.collection.length) {
      index = this.collectionIndex;
      const items = this.collection.map((entry, itemIndex) => ({ id: entry.id, index: itemIndex, title: entry.title || (entry.kind === 'playlist' ? 'Danh sách phát YouTube' : (itemIndex === index ? current.title || 'Video YouTube' : 'Video YouTube')), kind: entry.kind }));
      this.onQueue({ items, index, shuffle: this.shuffleEnabled, repeat: this.repeatMode, source: 'collection' });
      return;
    }
    if (this.currentItem?.kind === 'video') {
      this.onQueue({ items: [{ id: this.currentItem.id, index: 0, title: current.title || this.currentItem.title || 'Video YouTube' }], index: 0, shuffle: this.shuffleEnabled, repeat: this.repeatMode, source: 'single' });
    } else this.onQueue({ items: [], index: 0, shuffle: this.shuffleEnabled, repeat: this.repeatMode, source: 'empty' });
  }

  setCollection(items = []) {
    this.collection = Array.isArray(items) ? [...items] : [];
    this.collectionIndex = this.collection.findIndex(entry => entry.id === this.currentItem?.id && entry.kind === this.currentItem?.kind);
    this.#notifyQueue();
  }

  setShuffle(enabled) {
    this.shuffleEnabled = Boolean(enabled);
    if (this.ready) { try { this.player.setShuffle?.(this.shuffleEnabled); } catch { /* ignored */ } }
    this.onMode({ shuffle: this.shuffleEnabled, repeat: this.repeatMode });
    this.#notifyQueue();
    return this.shuffleEnabled;
  }

  setRepeat(mode) {
    this.repeatMode = ['off', 'all', 'one'].includes(mode) ? mode : 'off';
    if (this.ready) { try { this.player.setLoop?.(this.repeatMode === 'all'); } catch { /* ignored */ } }
    this.onMode({ shuffle: this.shuffleEnabled, repeat: this.repeatMode });
    this.#notifyQueue();
    return this.repeatMode;
  }

  playVideoAt(index) {
    if (!this.ready || !Number.isInteger(index) || index < 0) return;
    if (this.player.getPlaylist?.()?.length) {
      this.player.playVideoAt(index);
      return;
    }
    const item = this.collection[index];
    if (item) { this.load(item).catch(this.onError); return; }
    if (this.currentItem?.kind === 'video' && index === 0) { this.player.seekTo(0, true); this.player.playVideo(); }
  }

  play() { if (this.ready) this.player.playVideo(); }
  pause() { if (this.ready) this.player.pauseVideo(); }
  togglePlay() {
    if (!this.ready) return;
    const state = this.player.getPlayerState();
    if (state === window.YT.PlayerState.PLAYING || state === window.YT.PlayerState.BUFFERING) this.pause();
    else this.play();
  }
  next(fromEnded = false) {
    if (!this.ready) return;
    const playlist = this.player.getPlaylist?.() || [];
    if (playlist.length > 1) { this.player.nextVideo(); return; }
    if (this.collection.length > 1) {
      let nextIndex;
      if (this.shuffleEnabled) {
        const choices = this.collection.map((_, index) => index).filter(index => index !== this.collectionIndex);
        nextIndex = choices[Math.floor(Math.random() * choices.length)];
      } else nextIndex = (Math.max(-1, this.collectionIndex) + 1) % this.collection.length;
      const item = this.collection[nextIndex]; this.load(item).catch(this.onError);
      return;
    }
    if (this.currentItem?.kind === 'video' && (fromEnded || this.repeatMode === 'all')) { this.player.seekTo(0, true); this.player.playVideo(); }
    else this.player.nextVideo();
  }
  previous() {
    if (!this.ready) return;
    const playlist = this.player.getPlaylist?.() || [];
    if (playlist.length > 1) { this.player.previousVideo(); return; }
    if (this.collection.length > 1) {
      const nextIndex = (Math.max(0, this.collectionIndex) - 1 + this.collection.length) % this.collection.length;
      const item = this.collection[nextIndex]; this.load(item).catch(this.onError);
      return;
    }
    this.player.seekTo(0, true);
  }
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
    if (button) button.innerHTML = this.showing ? 'Ẩn trình phát <span>⌄</span>' : 'Hiện trình phát <span>⌃</span>';
  }
  destroy() {
    try { this.player?.destroy(); } catch { /* ignored */ }
    this.player = null; this.ready = false;
  }
}

export { parseYouTubeInput };
