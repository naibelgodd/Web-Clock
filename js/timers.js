function makeId() { return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }

export class TimerEngine {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.timers = new Map();
    this.alarms = [];
    this.interval = null;
    this.stopwatch = { running: false, elapsedMs: 0, startedAt: 0, laps: [] };
    this.pomodoro = {
      mode: 'focus', running: false, durationMs: 25 * 60_000, remainingMs: 25 * 60_000,
      endsAt: 0, session: 1, focus: 25, shortBreak: 5, longBreak: 15, sessionsBeforeLong: 4, autoStartBreaks: false
    };
  }

  start() {
    this.stop();
    this.tick();
    this.interval = setInterval(() => this.tick(), 250);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  stop() {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  onVisibility = () => { if (!document.hidden) this.tick(); };

  addTimer(durationMs, label = 'Timer', chime = 'soft-bell') {
    const duration = Math.max(1000, Number(durationMs) || 0);
    const id = makeId();
    this.timers.set(id, { id, label, durationMs: duration, remainingMs: duration, endAt: Date.now() + duration, running: true, completed: false, chime });
    this.callbacks.onUpdate?.(this.snapshot());
    return id;
  }

  pauseTimer(id) {
    const timer = this.timers.get(id);
    if (!timer || !timer.running) return;
    timer.remainingMs = Math.max(0, timer.endAt - Date.now());
    timer.running = false;
    this.callbacks.onUpdate?.(this.snapshot());
  }

  resumeTimer(id) {
    const timer = this.timers.get(id);
    if (!timer || timer.running || timer.completed) return;
    timer.endAt = Date.now() + timer.remainingMs;
    timer.running = true;
    this.callbacks.onUpdate?.(this.snapshot());
  }

  resetTimer(id) {
    const timer = this.timers.get(id);
    if (!timer) return;
    timer.running = false; timer.completed = false; timer.remainingMs = timer.durationMs; timer.endAt = 0;
    this.callbacks.onUpdate?.(this.snapshot());
  }

  removeTimer(id) { this.timers.delete(id); this.callbacks.onUpdate?.(this.snapshot()); }

  setAlarms(alarms) {
    this.alarms = Array.isArray(alarms) ? alarms : [];
    this.alarms.forEach(alarm => { if (alarm.nextFireAt === undefined) alarm.nextFireAt = null; });
  }

  snoozeAlarm(id, minutes = 5) {
    const alarm = this.alarms.find(item => item.id === id);
    if (!alarm) return false;
    alarm.snoozeRestoreEnabled = Boolean(alarm.enabled);
    alarm.snoozedUntil = Date.now() + Math.max(0, Number(minutes) || 0) * 60_000;
    alarm.enabled = true;
    alarm.snoozed = true;
    alarm.nextFireAt = alarm.snoozedUntil;
    this.callbacks.onAlarmsChanged?.(this.alarms);
    return true;
  }

  startStopwatch() {
    if (this.stopwatch.running) return;
    this.stopwatch.running = true;
    this.stopwatch.startedAt = Date.now();
    this.callbacks.onUpdate?.(this.snapshot());
  }

  pauseStopwatch() {
    if (!this.stopwatch.running) return;
    this.stopwatch.elapsedMs += Date.now() - this.stopwatch.startedAt;
    this.stopwatch.running = false;
    this.callbacks.onUpdate?.(this.snapshot());
  }

  resetStopwatch() {
    this.stopwatch = { running: false, elapsedMs: 0, startedAt: 0, laps: [] };
    this.callbacks.onUpdate?.(this.snapshot());
  }

  lapStopwatch() {
    const elapsed = this.getStopwatchElapsed();
    const previous = this.stopwatch.laps[0]?.elapsedMs || 0;
    this.stopwatch.laps.unshift({ id: makeId(), elapsedMs: elapsed, splitMs: elapsed - previous });
    this.callbacks.onUpdate?.(this.snapshot());
  }

  getStopwatchElapsed() {
    return this.stopwatch.elapsedMs + (this.stopwatch.running ? Date.now() - this.stopwatch.startedAt : 0);
  }

  configurePomodoro(settings = {}) {
    const p = this.pomodoro;
    const focus = clamp(settings.focus ?? p.focus, 1, 180);
    const shortBreak = clamp(settings.shortBreak ?? p.shortBreak, 1, 60);
    const longBreak = clamp(settings.longBreak ?? p.longBreak, 1, 120);
    const sessionsBeforeLong = clamp(settings.sessionsBeforeLong ?? p.sessionsBeforeLong, 2, 8);
    const autoStartBreaks = Boolean(settings.autoStartBreaks ?? p.autoStartBreaks);
    p.focus = focus; p.shortBreak = shortBreak; p.longBreak = longBreak;
    p.sessionsBeforeLong = sessionsBeforeLong; p.autoStartBreaks = autoStartBreaks;
    if (!p.running) {
      const minutes = p.mode === 'focus' ? focus : p.mode === 'long' ? longBreak : shortBreak;
      p.durationMs = minutes * 60_000;
      p.remainingMs = p.durationMs;
    }
    this.callbacks.onUpdate?.(this.snapshot());
  }

  startPomodoro() {
    const p = this.pomodoro;
    if (p.running) return;
    if (p.remainingMs <= 0) this.resetPomodoro();
    p.running = true;
    p.endsAt = Date.now() + p.remainingMs;
    this.callbacks.onUpdate?.(this.snapshot());
  }

  pausePomodoro() {
    const p = this.pomodoro;
    if (!p.running) return;
    p.remainingMs = Math.max(0, p.endsAt - Date.now());
    p.running = false;
    this.callbacks.onUpdate?.(this.snapshot());
  }

  resetPomodoro() {
    const p = this.pomodoro;
    p.running = false;
    const minutes = p.mode === 'focus' ? p.focus : p.mode === 'long' ? p.longBreak : p.shortBreak;
    p.durationMs = minutes * 60_000; p.remainingMs = p.durationMs; p.endsAt = 0;
    this.callbacks.onUpdate?.(this.snapshot());
  }

  skipPomodoro() {
    this.#advancePomodoro(true);
    this.callbacks.onUpdate?.(this.snapshot());
  }

  #advancePomodoro(skipped = false) {
    const p = this.pomodoro;
    const wasFocus = p.mode === 'focus';
    if (wasFocus && !skipped) p.session += 1;
    if (wasFocus) p.mode = (!skipped && (p.session - 1) % p.sessionsBeforeLong === 0) ? 'long' : 'short';
    else p.mode = 'focus';
    const minutes = p.mode === 'focus' ? p.focus : p.mode === 'long' ? p.longBreak : p.shortBreak;
    p.durationMs = minutes * 60_000; p.remainingMs = p.durationMs;
    p.running = Boolean(p.autoStartBreaks && p.mode !== 'focus');
    if (p.running) p.endsAt = Date.now() + p.remainingMs;
    else p.endsAt = 0;
    this.callbacks.onPomodoroPhase?.(p.mode, p.session, skipped);
  }

  tick() {
    const now = Date.now();
    let changed = false;
    for (const timer of this.timers.values()) {
      if (timer.running && now >= timer.endAt && !timer.completed) {
        timer.remainingMs = 0; timer.running = false; timer.completed = true; changed = true;
        this.callbacks.onTimerComplete?.(timer);
      }
    }
    if (this.stopwatch.running) changed = true;
    const p = this.pomodoro;
    if (p.running && now >= p.endsAt) {
      const finishedMode = p.mode;
      p.remainingMs = 0; p.running = false;
      this.callbacks.onPomodoroComplete?.(finishedMode, p.session);
      this.#advancePomodoro(false);
      changed = true;
    }
    if (this.#checkAlarms(now)) changed = true;
    if (changed) this.callbacks.onUpdate?.(this.snapshot());
  }

  #checkAlarms(now) {
    let fired = false;
    for (const alarm of this.alarms) {
      if (!alarm) continue;
      const wasSnoozed = Boolean(alarm.snoozedUntil || alarm.snoozed);
      let scheduled = Number(alarm.snoozedUntil || alarm.nextFireAt || 0);
      if (!alarm.enabled && !alarm.snoozedUntil) continue;
      if (!scheduled) {
        scheduled = nextAlarmTime(alarm, now);
        alarm.nextFireAt = scheduled;
      }
      if (scheduled && now >= scheduled && alarm.lastFiredAt !== scheduled) {
        alarm.lastFiredAt = scheduled;
        alarm.snoozedUntil = null;
        alarm.snoozed = false;
        alarm.nextFireAt = null;
        if (wasSnoozed) {
          alarm.enabled = Boolean(alarm.snoozeRestoreEnabled);
          delete alarm.snoozeRestoreEnabled;
        } else if (!(Array.isArray(alarm.days) && alarm.days.length)) {
          alarm.enabled = false;
        }
        this.callbacks.onAlarm?.(alarm, wasSnoozed);
        fired = true;
      }
    }
    if (fired) this.callbacks.onAlarmsChanged?.(this.alarms);
    return fired;
  }

  snapshot() {
    const now = Date.now();
    const timers = [...this.timers.values()].map(timer => ({ ...timer, displayRemainingMs: timer.running ? Math.max(0, timer.endAt - now) : timer.remainingMs }));
    const p = this.pomodoro;
    return {
      timers,
      stopwatch: { ...this.stopwatch, displayElapsedMs: this.getStopwatchElapsed() },
      pomodoro: { ...p, displayRemainingMs: p.running ? Math.max(0, p.endsAt - now) : p.remainingMs }
    };
  }

  destroy() { this.stop(); this.timers.clear(); }
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, Number(value) || min)); }

function nextAlarmTime(alarm, now) {
  if (!alarm.time) return null;
  const [hours, minutes] = alarm.time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (alarm.date) {
    const date = new Date(`${alarm.date}T${alarm.time}:00`);
    return date.getTime() > now ? date.getTime() : null;
  }
  const days = Array.isArray(alarm.days) ? alarm.days.map(Number) : [];
  if (days.length) {
    for (let offset = 0; offset <= 7; offset += 1) {
      const candidate = new Date(now);
      candidate.setDate(candidate.getDate() + offset);
      candidate.setHours(hours, minutes, 0, 0);
      if (days.includes(candidate.getDay()) && candidate.getTime() > now) return candidate.getTime();
    }
    return null;
  }
  const candidate = new Date(now);
  candidate.setHours(hours, minutes, 0, 0);
  if (candidate.getTime() <= now) candidate.setDate(candidate.getDate() + 1);
  return candidate.getTime();
}

export function formatDuration(ms, decimals = false) {
  const safe = Math.max(0, ms);
  const totalSeconds = safe / 1000;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  if (decimals) return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(Math.floor((safe % 1000) / 10)).padStart(2, '0')}`;
  if (hours > 0) return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
