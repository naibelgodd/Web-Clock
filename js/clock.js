const two = value => String(value).padStart(2, '0');
const numberWords = ['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín','mười','mười một','mười hai','mười ba','mười bốn','mười lăm','mười sáu','mười bảy','mười tám','mười chín'];
const tensWords = ['', '', 'hai mươi', 'ba mươi', 'bốn mươi', 'năm mươi'];
function toWords(number) {
  if (number < 20) return numberWords[number];
  const tens = Math.floor(number / 10);
  const unit = number % 10;
  if (!unit) return tensWords[tens];
  const unitWord = unit === 1 ? 'mốt' : unit === 4 ? 'tư' : unit === 5 ? 'lăm' : numberWords[unit];
  return `${tensWords[tens]} ${unitWord}`;
}

export class ClockEngine {
  constructor(getSettings, callbacks = {}) {
    this.getSettings = getSettings;
    this.callbacks = callbacks;
    this.targets = [];
    this.timer = null;
    this.lastMinute = null;
    this.lastHour = null;
    this.lastSecond = null;
    this.lastDisplayedText = '';
  }

  addTarget(element, context = 'home') {
    if (!element) return;
    this.targets.push({ element, context });
  }

  start() {
    this.stop();
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 250);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  onVisibility = () => {
    if (!document.hidden) this.tick();
  };

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  setSettings() { this.tick(); }

  getDateParts(now, settings) {
    const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    if (settings.timezone !== 'local') options.timeZone = settings.timezone;
    const date = new Intl.DateTimeFormat(settings.locale || 'vi-VN', options).format(now);
    const dateOptions = { day: 'numeric' };
    if (settings.showMonth !== false) dateOptions.month = 'long';
    if (settings.showYear) dateOptions.year = 'numeric';
    if (settings.showWeekday) dateOptions.weekday = 'long';
    if (settings.timezone !== 'local') dateOptions.timeZone = settings.timezone;
    const locale = settings.locale || 'vi-VN';
    switch (settings.datePattern) {
      case 'numeric': return new Intl.DateTimeFormat(locale, { day: '2-digit', ...(settings.showMonth !== false ? { month: '2-digit' } : {}), ...(settings.showYear ? { year: 'numeric' } : {}), ...(settings.timezone !== 'local' ? { timeZone: settings.timezone } : {}) }).format(now);
      case 'us': return new Intl.DateTimeFormat('en-US', { ...(settings.showMonth !== false ? { month: '2-digit' } : {}), day: '2-digit', ...(settings.showYear ? { year: 'numeric' } : {}), ...(settings.timezone !== 'local' ? { timeZone: settings.timezone } : {}) }).format(now);
      case 'month': return new Intl.DateTimeFormat(locale, dateOptions).format(now);
      case 'vn': {
        const parts = new Intl.DateTimeFormat('vi-VN', { ...(settings.showWeekday ? { weekday: 'long' } : {}), day: 'numeric', ...(settings.showMonth !== false ? { month: 'numeric' } : {}), ...(settings.showYear ? { year: 'numeric' } : {}), ...(settings.timezone !== 'local' ? { timeZone: settings.timezone } : {}) }).formatToParts(now);
        const get = type => parts.find(part => part.type === type)?.value || '';
        const weekday = settings.showWeekday ? `${get('weekday').replace(/^./, c => c.toLocaleUpperCase('vi-VN'))}, ` : '';
        return `${weekday}ngày ${get('day')}${settings.showMonth !== false ? ` tháng ${get('month')}` : ''}${settings.showYear ? ` năm ${get('year')}` : ''}`;
      }
      case 'short': return new Intl.DateTimeFormat(locale, { ...(settings.showWeekday ? { weekday: 'short' } : {}), day: 'numeric', ...(settings.showMonth !== false ? { month: 'short' } : {}), ...(settings.showYear ? { year: 'numeric' } : {}), ...(settings.timezone !== 'local' ? { timeZone: settings.timezone } : {}) }).format(now);
      default: return new Intl.DateTimeFormat(locale, { ...(settings.showWeekday ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', ...(settings.showYear ? { year: 'numeric' } : {}), ...(settings.timezone !== 'local' ? { timeZone: settings.timezone } : {}) }).format(now);
    }
  }

  getTime(now, settings) {
    const options = { hour: '2-digit', minute: '2-digit', hourCycle: settings.timeFormat === 12 ? 'h12' : 'h23' };
    if (settings.showSeconds) options.second = '2-digit';
    if (settings.timezone !== 'local') options.timeZone = settings.timezone;
    const parts = new Intl.DateTimeFormat(settings.locale || 'vi-VN', options).formatToParts(now);
    const get = type => parts.find(part => part.type === type)?.value || '';
    const hour = get('hour');
    const minute = get('minute');
    const second = get('second');
    const dayPeriod = get('dayPeriod');
    const sep = settings.separator ?? ':';
    let result = `${hour}${sep}${minute}`;
    if (settings.showSeconds) result += `${sep}${second}`;
    if (settings.timeFormat === 12 && settings.showAmPm && dayPeriod) result += ` ${dayPeriod}`;
    return { result, hour: Number(hour), minute: Number(minute), second: Number(second), dayPeriod };
  }

  tick() {
    const settings = this.getSettings();
    const now = new Date();
    let formatted;
    try { formatted = this.getTime(now, settings); }
    catch (error) {
      console.warn('Invalid timezone or locale; using device time.', error);
      formatted = this.getTime(now, { ...settings, timezone: 'local', locale: 'en-US' });
    }
    let dateText = '';
    if (settings.showDate) {
      try { dateText = this.getDateParts(now, settings); }
      catch (error) {
        console.warn('Invalid date locale or timezone; using device date.', error);
        try { dateText = this.getDateParts(now, { ...settings, timezone: 'local', locale: 'en-US' }); } catch { dateText = now.toDateString(); }
      }
    }
    const currentMinuteKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${formatted.hour}-${formatted.minute}-${formatted.dayPeriod}`;
    const currentHourKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${formatted.hour}-${formatted.dayPeriod}`;
    const textChanged = formatted.result !== this.lastDisplayedText;
    if (this.lastMinute && currentMinuteKey !== this.lastMinute) {
      this.callbacks.onMinute?.(settings);
    }
    if (this.lastHour && currentHourKey !== this.lastHour) {
      this.callbacks.onHour?.(settings);
    }
    if (textChanged && settings.style === 'flip') this.callbacks.onDigitChange?.();
    this.lastMinute = currentMinuteKey;
    this.lastHour = currentHourKey;
    this.lastSecond = formatted.second;
    this.lastDisplayedText = formatted.result;
    const display = settings.style === 'words' ? `${toWords(formatted.hour)} ${toWords(formatted.minute)}` : formatted.result;
    for (const { element } of this.targets) this.render(element, settings, display, dateText, formatted, now);
    const sideTime = document.getElementById('sidebarTime');
    const sideDate = document.getElementById('sidebarDate');
    if (sideTime) sideTime.textContent = formatted.result.replace(settings.separator, ':');
    if (sideDate) sideDate.textContent = new Intl.DateTimeFormat(settings.locale || 'vi-VN', { weekday: 'short', day: 'numeric', month: 'short' }).format(now);
    const greeting = document.getElementById('greetingText');
    if (greeting) {
      const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', ...(settings.timezone !== 'local' ? { timeZone: settings.timezone } : {}) }).format(now));
      const profileName = this.callbacks.getName?.() || 'Guest';
      const greetingWord = hour < 12 ? 'A peaceful morning' : hour < 18 ? 'A quiet afternoon' : 'A gentle evening';
      const customGreeting = settings.greeting ? settings.greeting.replaceAll('{{name}}', profileName) : '';
      greeting.textContent = customGreeting || `${greetingWord}, ${profileName}.`;
    }
    const message = document.getElementById('heroMessage');
    if (message) message.textContent = settings.message || 'Take a breath. You are right where you need to be.';
    const zone = document.getElementById('timezoneLabel');
    if (zone) zone.textContent = settings.timezone === 'local' ? 'DEVICE LOCAL TIME' : settings.timezone.replaceAll('_', ' ').toUpperCase();
  }

  render(container, settings, display, dateText, time, now) {
    const style = settings.style || 'digital';
    const dateMarkup = dateText ? `<div class="clock-sub">${escapeHTML(dateText)}</div>` : '';
    container.className = `clock-variant ${style}`;
    container.style.setProperty('--clock-color', settings.color || '#f3f0e9');
    container.style.setProperty('--clock-scale', String((Number(settings.size) || 100) / 100));
    container.style.setProperty('--clock-opacity', String((Number(settings.opacity) || 100) / 100));
    container.style.setProperty('--clock-weight', String(settings.weight || 300));
    container.style.setProperty('--clock-spacing', `${Number(settings.letterSpacing || 0)}px`);
    container.style.setProperty('--shadow-alpha', String((Number(settings.shadowStrength) || 0) / 100));
    container.style.fontFamily = settings.font === 'custom' ? 'RelaxUploadedFont, Manrope, sans-serif' : settings.font;
    if (style === 'analog') {
      const second = Number(time.second || 0);
      const minute = Number(time.minute || 0) + second / 60;
      let hour24;
      try { hour24 = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', ...(settings.timezone !== 'local' ? { timeZone: settings.timezone } : {}) }).format(now)) % 24; }
      catch { hour24 = now.getHours(); }
      const hour = (hour24 % 12) + minute / 60;
      container.innerHTML = `<div class="analog-face"><span class="analog-hand hour" style="transform:translateX(-50%) rotate(${hour * 30}deg)"></span><span class="analog-hand minute" style="transform:translateX(-50%) rotate(${minute * 6}deg)"></span>${settings.showSeconds ? `<span class="analog-hand second" style="transform:translateX(-50%) rotate(${second * 6}deg)"></span>` : ''}<span class="analog-pin"></span></div>${dateMarkup}`;
    } else {
      let timeText = display;
      if (style === 'minimal') timeText = timeText.replace(/:/g, ' · ');
      if (style === 'classic') timeText = timeText.replace(/\d+/g, part => toRoman(Number(part)));
      container.innerHTML = `<div class="clock-main">${escapeHTML(timeText)}</div>${dateMarkup}`;
    }
    const duration = settings.reducedMotion ? 0 : Number(settings.effectDuration) || 350;
    container.style.transitionDuration = `${duration}ms`;
    if (container.id === 'clockMount') {
      const heroCenter = document.querySelector('#homeHero .hero-center');
      const offset = settings.position === 'top' ? '-42px' : settings.position === 'bottom' ? '42px' : '0px';
      if (heroCenter) heroCenter.style.transform = settings.reducedMotion ? 'none' : `translateY(${offset})`;
    }
  }
}

function toRoman(value) {
  if (!Number.isFinite(value) || value < 1 || value > 59) return String(value);
  const values = [[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  let remaining = value, result = '';
  for (const [amount, symbol] of values) while (remaining >= amount) { result += symbol; remaining -= amount; }
  return result;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
