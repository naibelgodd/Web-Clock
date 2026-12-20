import test from 'node:test';
import assert from 'node:assert/strict';
import { TimerEngine, formatDuration } from '../js/timers.js';
import { ClockEngine } from '../js/clock.js';
import { parseYouTubeInput, YouTubeManager } from '../js/youtube.js';

test('formatDuration formats timer and stopwatch values', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65_000), '01:05');
  assert.equal(formatDuration(3_661_000), '01:01:01');
  assert.equal(formatDuration(12_340, true), '00:12.34');
});

test('TimerEngine creates, pauses, resumes and removes timers', () => {
  const engine = new TimerEngine();
  const id = engine.addTimer(10_000, 'Test timer');
  assert.equal(engine.timers.get(id).running, true);
  engine.pauseTimer(id);
  assert.equal(engine.timers.get(id).running, false);
  assert.ok(engine.timers.get(id).remainingMs <= 10_000);
  engine.resumeTimer(id);
  assert.equal(engine.timers.get(id).running, true);
  engine.removeTimer(id);
  assert.equal(engine.timers.has(id), false);
});

test('TimerEngine stopwatch records laps and resets', () => {
  const originalNow = Date.now;
  let now = 1_000;
  Date.now = () => now;
  try {
    const engine = new TimerEngine();
    engine.startStopwatch();
    now += 1_250;
    engine.lapStopwatch();
    assert.equal(engine.stopwatch.laps.length, 1);
    assert.equal(engine.stopwatch.laps[0].elapsedMs, 1_250);
    engine.pauseStopwatch();
    engine.resetStopwatch();
    assert.equal(engine.getStopwatchElapsed(), 0);
  } finally { Date.now = originalNow; }
});

test('ClockEngine formats time using a selected locale and 12/24-hour mode', () => {
  const engine = new ClockEngine(() => ({}));
  const date = new Date('2026-12-20T13:05:09.000Z');
  const utc24 = engine.getTime(date, { timezone: 'UTC', locale: 'en-US', timeFormat: 24, showSeconds: true, separator: ':', showAmPm: true });
  assert.equal(utc24.result, '13:05:09');
  const utc12 = engine.getTime(date, { timezone: 'UTC', locale: 'en-US', timeFormat: 12, showSeconds: false, separator: '.', showAmPm: true });
  assert.equal(utc12.result, '01.05 PM');
});

test('YouTube input parser recognizes playlist and video links', () => {
  assert.deepEqual(parseYouTubeInput('https://www.youtube.com/playlist?list=PL1234567890abcdef'), {
    id: 'PL1234567890abcdef', kind: 'playlist', url: 'https://www.youtube.com/playlist?list=PL1234567890abcdef'
  });
  assert.equal(parseYouTubeInput('https://youtu.be/abcdefghijk').kind, 'video');
  assert.equal(parseYouTubeInput('abcdefghijk').id, 'abcdefghijk');
  assert.throws(() => parseYouTubeInput('https://example.com/clip'), /Chỉ hỗ trợ liên kết YouTube/);
});

test('TimerEngine completes deadlines from timestamps rather than tick counts', () => {
  const originalNow = Date.now;
  let now = 10_000;
  Date.now = () => now;
  try {
    const completed = [];
    const engine = new TimerEngine({ onTimerComplete: timer => completed.push(timer.id) });
    const id = engine.addTimer(2_000, 'Deadline');
    now += 1_999; engine.tick();
    assert.equal(completed.length, 0);
    now += 2; engine.tick();
    assert.deepEqual(completed, [id]);
    assert.equal(engine.timers.get(id).completed, true);
  } finally { Date.now = originalNow; }
});

test('TimerEngine alarm snooze restores the prior enabled state for one-time alarms', () => {
  const originalNow = Date.now;
  let now = 50_000;
  Date.now = () => now;
  try {
    const fired = [];
    const alarm = { id: 'one-shot', time: '08:00', days: [], enabled: true, snoozed: true, snoozedUntil: now + 2_000, nextFireAt: now + 2_000, snoozeRestoreEnabled: false };
    const engine = new TimerEngine({ onAlarm: item => fired.push(item.id) });
    engine.setAlarms([alarm]);
    now += 2_001; engine.tick();
    assert.deepEqual(fired, ['one-shot']);
    assert.equal(alarm.enabled, false);
    assert.equal(alarm.snoozedUntil, null);
  } finally { Date.now = originalNow; }
});

test('TimerEngine applies Pomodoro settings and starts with a timestamp deadline', () => {
  const originalNow = Date.now;
  let now = 900_000;
  Date.now = () => now;
  try {
    const engine = new TimerEngine();
    engine.configurePomodoro({ focus: 1, shortBreak: 2, longBreak: 8, sessionsBeforeLong: 3 });
    engine.startPomodoro();
    assert.equal(engine.pomodoro.endsAt, now + 60_000);
    now += 60_001; engine.tick();
    assert.equal(engine.pomodoro.mode, 'short');
    assert.equal(engine.pomodoro.remainingMs, 2 * 60_000);
  } finally { Date.now = originalNow; }
});


test('YouTube queue shows the locally saved video collection and selected item', () => {
  let latestQueue = null;
  // Exercise the real manager without loading the remote iframe API.
  const yt = new YouTubeManager({ onQueue: queue => { latestQueue = queue; } });
  const items = [
    { id: 'abcdefghijk', kind: 'video', title: 'Video A' },
    { id: 'lmnopqrstuv', kind: 'video', title: 'Video B' }
  ];
  yt.ready = true;
  yt.player = { getPlaylist: () => [], getVideoData: () => ({ title: 'Video A' }) };
  yt.currentItem = items[0];
  yt.setCollection(items);
  assert.equal(latestQueue.source, 'collection');
  assert.equal(latestQueue.items.length, 2);
  assert.equal(latestQueue.index, 0);
  assert.equal(latestQueue.items[1].title, 'Video B');
});

test('YouTube shuffle and repeat modes retain the selected states', () => {
  let latestMode = null;
  const yt = new YouTubeManager({ onMode: mode => { latestMode = mode; } });
  assert.equal(yt.setShuffle(true), true);
  assert.equal(yt.setRepeat('all'), 'all');
  assert.deepEqual(latestMode, { shuffle: true, repeat: 'all' });
  assert.equal(yt.setRepeat('one'), 'one');
  assert.equal(yt.setRepeat('off'), 'off');
});

test('TimerEngine notifies the UI with the newly created countdown ID', () => {
  let lastSnapshot = null;
  const engine = new TimerEngine({ onUpdate: snapshot => { lastSnapshot = snapshot; } });
  const id = engine.addTimer(5_000, 'Bộ đếm chính');
  assert.ok(lastSnapshot);
  assert.equal(lastSnapshot.timers.length, 1);
  assert.equal(lastSnapshot.timers[0].id, id);
  assert.equal(lastSnapshot.timers[0].running, true);
  assert.ok(lastSnapshot.timers[0].displayRemainingMs > 0);
});
