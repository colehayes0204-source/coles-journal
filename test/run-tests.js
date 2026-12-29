'use strict';
// Headless tests: logs CRUD + stats, and the X API mentor path with mocked responses.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { Store, computeStats, computeRuleStreak, computePnlCalendar, normalizeHandles, youtubeId } = require('../src/store');
const { tradingSessions } = require('../src/sessions');
const { audioExtension, safeStoredAudioName, themeSongFileUrl, safeStoredBackgroundName, backgroundFileUrl, backgroundKind, recapFileUrl } = require('../src/media-path');
const { shouldDismissEntrance, shouldReturnToStart } = require('../src/entrance-gate');
const { normalizeLibrary, pickStartBackground, nextShuffleBackground, fallbackChain, normalizeSpeed } = require('../src/backgrounds');
const { futuresPnl, rMultiple, report, propStatus, parseCsv, suggestMap, applyCsvMap, sessionFromTime } = require('../src/journal-math');
const accurate = require('../src/data/accuratePlaybook');
const desk = require('../src/desk-math');
const fresh = require('../src/fresh-start');

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('  ✓ ' + name); };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gon-test-'));

function mockFetch(routes, calls) {
  return async (url, opts) => {
    calls.push({ url: String(url), auth: opts && opts.headers && opts.headers.Authorization });
    for (const [re, h] of routes) if (re.test(url)) {
      const r = typeof h === 'function' ? h(String(url)) : h;
      const headers = new Map(Object.entries(r.headers || {}));
      return { status: r.status || 200, ok: (r.status || 200) < 400, headers: { get: k => headers.get(k) ?? null },
        json: async () => r.body, arrayBuffer: async () => Buffer.from('fakeimg') };
    }
    throw new Error('unexpected url ' + url);
  };
}

(async () => {
  console.log('Logs CRUD');
  const dir = tmp(); const store = new Store(dir);
  let a, b;
  await test('create validates required fields', () => {
    assert.throws(() => store.createLog({ date: 'bad', instrument: '', direction: 'up' }), /date.*instrument.*direction/);
    assert.throws(() => store.createLog({ date: '2026-11-06', instrument: 'MNQ', direction: 'long', resultR: 'abc' }), /resultR must be a number/);
  });
  await test('create stores normalized values', () => {
    a = store.createLog({ date: '2026-11-05', time: '10:02', instrument: 'mnq', direction: 'long', entry: '21050.25', stop: '21040', target: '21100', resultR: '5', pnl: '250', setup: '10am sweep + CISD', notes: 'clean', mindset: 'calm' });
    b = store.createLog({ date: '2026-11-06', instrument: 'MES', direction: 'short', resultR: -1, pnl: -100 });
    assert.strictEqual(a.instrument, 'MNQ'); assert.strictEqual(a.entry, 21050.25); assert.strictEqual(a.resultR, 5);
    assert.strictEqual(store.listLogs().length, 2); assert.strictEqual(store.listLogs()[0].id, b.id); // newest first
  });
  await test('screenshots are copied into app data and removed with the log', () => {
    const src = path.join(dir, 'chart.png'); fs.writeFileSync(src, 'png');
    const name = store.importScreenshot(src);
    assert.ok(fs.existsSync(store.shotPath(name)));
    store.updateLog(b.id, { screenshots: [name] });
    assert.deepStrictEqual(store.getLog(b.id).screenshots, [name]);
    assert.throws(() => store.importScreenshot(path.join(dir, 'x.exe')), /unsupported/);
    store.deleteLog(b.id);
    assert.ok(!fs.existsSync(store.shotPath(name)));
    b = store.createLog({ date: '2026-11-06', instrument: 'MES', direction: 'short', resultR: -1, pnl: -100 });
  });
  await test('update edits fields and rejects bad data', () => {
    const u = store.updateLog(a.id, { resultR: 4.5, mindset: 'patient' });
    assert.strictEqual(u.resultR, 4.5); assert.strictEqual(u.mindset, 'patient'); assert.strictEqual(u.setup, '10am sweep + CISD');
    assert.throws(() => store.updateLog(a.id, { direction: 'sideways' }), /direction/);
    assert.throws(() => store.updateLog('nope', {}), /not found/);
  });
  await test('delete removes the log', () => {
    const c = store.createLog({ date: '2026-11-07', instrument: 'MGC', direction: 'long', resultR: 0 });
    assert.ok(store.deleteLog(c.id)); assert.ok(!store.deleteLog(c.id));
    assert.strictEqual(store.listLogs().length, 2);
  });
  await test('stats: total R, win rate, streak, curve', () => {
    store.createLog({ date: '2026-11-10', instrument: 'MNQ', direction: 'long', resultR: -1, pnl: -50 });
    const s = computeStats(store.listLogs(), new Date('2026-11-10T12:00:00'));
    assert.strictEqual(s.totalR, 2.5); assert.strictEqual(s.winRate, 33.3); assert.strictEqual(s.totalPnl, 100);
    assert.strictEqual(s.streak, 2); assert.strictEqual(s.streakType, 'L'); assert.deepStrictEqual(s.curve, [4.5, 3.5, 2.5]);
    assert.strictEqual(s.todayR, -1);
  });
  await test('data persists to logs.json', () => { assert.strictEqual(new Store(dir).listLogs().length, 3); });
  await test('handle normalization', () => {
    assert.deepStrictEqual(normalizeHandles('@Alpha, beta\nhttps://x.com/Gamma_1/status/1 @alpha bad-handle!'), ['Alpha', 'beta', 'Gamma_1']);
  });

  console.log('Rules & rule streak');
  await test('default rules are Cole\'s 4 mental rules and are editable', () => {
    const st = new Store(tmp());
    assert.strictEqual(st.getSettings().rules.length, 4); assert.match(st.getSettings().rules[0], /revenge/i);
    const saved = st.saveSettings({ rules: ['  Only A+ setups ', '', 'Max 2 trades'] });
    assert.deepStrictEqual(saved.rules, ['Only A+ setups', 'Max 2 trades']);
  });
  await test('logs keep rulesBroken + emotions', () => {
    const st = new Store(tmp());
    const l = st.createLog({ date: '2026-11-06', instrument: 'MNQ', direction: 'long', followedPlan: false, rulesBroken: ['No revenge trading.'], emotions: ['Revenge'] });
    assert.strictEqual(l.followedPlan, false); assert.deepStrictEqual(l.rulesBroken, ['No revenge trading.']); assert.deepStrictEqual(l.emotions, ['Revenge']);
    assert.strictEqual(st.createLog({ date: '2026-11-07', instrument: 'MNQ', direction: 'long' }).followedPlan, null);
  });
  await test('streak counts consecutive kept days, resets on a broken day, ignores unanswered', () => {
    const L = (date, f) => ({ date, followedPlan: f });
    let r = computeRuleStreak([L('2026-11-01', true), L('2026-11-02', true), L('2026-11-03', true), L('2026-11-04', false), L('2026-11-05', true), L('2026-11-06', null), L('2026-11-07', true)]);
    assert.strictEqual(r.current, 2); assert.strictEqual(r.best, 3); assert.strictEqual(r.lastBroken, '2026-11-04');
    r = computeRuleStreak([L('2026-11-01', true), L('2026-11-01', false)]);   // one bad trade breaks the whole day
    assert.strictEqual(r.current, 0); assert.strictEqual(r.best, 0); assert.strictEqual(r.byDate['2026-11-01'], false);
    r = computeRuleStreak([]); assert.strictEqual(r.current, 0); assert.strictEqual(r.days.length, 0);
    assert.strictEqual(computeStats([{ date: '2026-11-01', followedPlan: true, resultR: 1, createdAt: 1 }]).rules.current, 1);
  });

  console.log('Mentors, motivation, recaps');
  await test('saved X handles and education mentors become the mentor list without dropping a video', () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ mentors: ['ict_mentor'], profile: { name: 'Cole' } }));
    fs.writeFileSync(path.join(dir, 'education.json'), JSON.stringify([{ id: 'e1', title: 'Lesson', mentor: 'nq_mentor', url: 'https://example.com/v', createdAt: 1, date: '2026-11-10' }]));
    const store = new Store(dir);
    const names = store.getSettings().eduMentors.map(m => m.name).sort();
    assert.deepStrictEqual(names, ['ict_mentor', 'nq_mentor']);
    assert.strictEqual(store.listEducation()[0].mentor, 'nq_mentor');
    const renamed = store.renameEduMentor(store.getSettings().eduMentors.find(m => m.name === 'nq_mentor').id, 'NQ Mentor');
    assert.strictEqual(renamed.education[0].mentor, 'NQ Mentor');
    const removed = store.deleteEduMentor(renamed.settings.eduMentors.find(m => m.name === 'NQ Mentor').id);
    assert.strictEqual(removed.education[0].mentor, '');
  });
  await test('a quote can be pinned and a recap file is copied byte for byte', async () => {
    const dir = tmp();
    const nested = path.join(dir, "Cole's Journal");
    fs.mkdirSync(nested);
    const store = new Store(path.join(dir, 'data'));
    const quote = store.createMotivation({ kind: 'quote', text: 'Stay with the plan.', author: 'Cole', pinned: true });
    assert.strictEqual(store.listMotivation()[0].id, quote.id);
    assert.strictEqual(store.listMotivation()[0].pinned, true);
    const bytes = Buffer.from('ftyp-unique-recap-bytes');
    const src = path.join(nested, "Morning recap.MP4");
    fs.writeFileSync(src, bytes);
    const item = await store.addRecap({ date: '2026-11-12', srcPath: src, title: 'Morning' });
    assert.deepStrictEqual(fs.readFileSync(store.recapPath(item.date, item.file)), bytes);
    assert.ok(store.recapPath(item.date, item.file).includes(path.join('recaps', '2026-11-12')));
    assert.strictEqual(recapFileUrl(item.date, item.file), 'journal-media://recap/2026-11-12/' + item.file);
    assert.strictEqual(store.deleteRecap(item.id), true);
    assert.strictEqual(fs.existsSync(store.recapPath(item.date, item.file)), false);
  });

  console.log('P&L calendar');
  await test('month and week totals count only in-month days', () => {
    const logs = [
      { date: '2026-11-02', pnl: 100, resultR: 2 },
      { date: '2026-11-02', pnl: -40, resultR: -1 },
      { date: '2026-11-03', pnl: 250, resultR: 5 },
      { date: '2026-11-10', pnl: -70, resultR: -1 },
      { date: '2026-10-31', pnl: 999, resultR: 9 },
    ];
    const cal = computePnlCalendar(logs, 2026, 11);
    assert.strictEqual(cal.monthPnl, 240);
    assert.strictEqual(cal.monthR, 5);
    assert.strictEqual(cal.winDays, 2);
    assert.strictEqual(cal.lossDays, 1);
    assert.strictEqual(cal.flatDays, 0);
    const week = cal.weeks.find(w => w.days.some(d => d.date === '2026-11-02'));
    assert.strictEqual(week.totalPnl, 310);
    assert.strictEqual(week.totalR, 6);
    assert.strictEqual(week.days.find(d => d.date === '2026-11-02').pnl, 60);
    assert.strictEqual(week.days.find(d => d.date === '2026-11-02').r, 1);
    assert.strictEqual(week.days.find(d => d.date === '2026-11-02').trades, 2);
    assert.ok(cal.weeks.every(w => w.days.length === 7));
    assert.strictEqual(cal.weeks.reduce((s, w) => s + w.totalPnl, 0), cal.monthPnl);
  });

  console.log('Education');
  await test('education stores a link, edits notes, and deletes the files', () => {
    const dir = tmp(); const store = new Store(dir);
    assert.throws(() => store.createEducation({ title: '', url: 'https://example.com/a' }), /title/);
    assert.throws(() => store.createEducation({ title: 'Lesson', url: 'http://example.com/a' }), /https/);
    const src = path.join(dir, 'clip.mp4'); fs.writeFileSync(src, 'video');
    const file = store.importVideo(src);
    const item = store.createEducation({ title: 'Sweep walkthrough', mentor: '@nq_mentor', tags: 'sweep, CISD', date: '2026-11-10', notes: 'Wait.', url: '', file, stamps: [{ t: '1:20', note: 'entry' }] });
    assert.strictEqual(item.mentor, 'nq_mentor');
    assert.deepStrictEqual(item.tags, ['sweep', 'CISD']);
    assert.strictEqual(item.stamps[0].note, 'entry');
    assert.strictEqual(store.listEducation()[0].id, item.id);
    const thumb = store.saveThumbBuffer(Buffer.from('jpeg'), '.jpg');
    const updated = store.updateEducation(item.id, { watched: true, thumb, notes: 'Updated' });
    assert.strictEqual(updated.watched, true);
    assert.strictEqual(updated.file, file);
    assert.ok(fs.existsSync(store.videoPath(file)));
    assert.strictEqual(store.deleteEducation(item.id), true);
    assert.strictEqual(store.listEducation().length, 0);
    assert.ok(!fs.existsSync(store.videoPath(file)));
    assert.ok(!fs.existsSync(store.thumbPath(thumb)));
    assert.strictEqual(youtubeId('https://www.youtube.com/watch?v=abcdefghijk'), 'abcdefghijk');
    assert.strictEqual(youtubeId('https://youtu.be/abcdefghijk'), 'abcdefghijk');
    assert.strictEqual(youtubeId('https://example.com/v'), null);
  });

  console.log('Trading sessions (ET)');
  const expectSession = (iso, active, kind, name) => {
    const s = tradingSessions(new Date(iso));
    assert.deepStrictEqual(s.active, active, iso + ' active ' + s.phrase);
    assert.strictEqual(s.next.kind, kind);
    assert.strictEqual(s.next.name, name);
    assert.ok(s.countdownMs > 0);
  };
  await test('London and New York overlap at 10:00 ET, winter and summer', () => {
    expectSession('2026-01-05T15:00:00Z', ['london', 'ny'], 'close', 'London');
    expectSession('2026-07-06T14:00:00Z', ['london', 'ny'], 'close', 'London');
  });
  await test('Asia, the gap, and the London open are ordered', () => {
    expectSession('2026-01-06T01:00:00Z', ['asia'], 'open', 'London'); // Mon 20:00 EST
    expectSession('2026-01-06T07:00:00Z', ['asia'], 'open', 'London'); // Tue 02:00
    expectSession('2026-01-06T08:30:00Z', ['asia', 'london'], 'close', 'Asia'); // Tue 03:30
    expectSession('2026-01-05T23:00:00Z', [], 'open', 'Asia'); // Mon 18:00
    expectSession('2026-01-05T17:00:00Z', ['ny'], 'close', 'New York'); // Mon 12:00
  });
  await test('weekend is closed from Friday 17:00 ET until Sunday 18:00 ET', () => {
    expectSession('2026-01-09T21:00:00Z', ['ny'], 'close', 'New York'); // Fri 16:00
    const fri = tradingSessions(new Date('2026-01-09T23:00:00Z')); // Fri 18:00 EST
    assert.strictEqual(fri.closed, true);
    assert.deepStrictEqual(fri.active, []);
    assert.strictEqual(fri.next.at, '2026-01-11T23:00:00.000Z');
    assert.strictEqual(tradingSessions(new Date('2026-01-10T17:00:00Z')).closed, true); // Saturday
    const sunEarly = tradingSessions(new Date('2026-01-11T22:59:00Z')); // Sun 17:59 EST
    assert.strictEqual(sunEarly.closed, true);
    assert.ok(sunEarly.countdownMs < 90 * 1000);
    const sunOpen = tradingSessions(new Date('2026-01-11T23:00:00Z')); // Sun 18:00 EST
    assert.strictEqual(sunOpen.closed, false);
    assert.deepStrictEqual(sunOpen.active, []);
    assert.strictEqual(sunOpen.next.name, 'Asia');
  });
  console.log('Theme song paths');
  await test('mp3 paths with spaces, apostrophes, and backslashes become a safe URL', () => {
    const messy = "C:\\Users\\Cole\\AppData\\Roaming\\Cole's Journal\\My Song #1.MP3";
    assert.strictEqual(audioExtension(messy), '.mp3');
    assert.strictEqual(audioExtension('/tmp/track.M4A'), '.m4a');
    const stored = safeStoredAudioName('abc-123', messy);
    assert.strictEqual(stored, 'abc-123.mp3');
    const url = themeSongFileUrl(stored);
    assert.strictEqual(url, 'journal-media://theme/abc-123.mp3');
    assert.ok(!/['\\ #%]/.test(url));
    assert.strictEqual(themeSongFileUrl("..\\..\\Cole's Journal\\secret.mp3"), 'journal-media://theme/secret.mp3');
    assert.throws(() => themeSongFileUrl("Cole's song.mp3"), /unsafe/);
    assert.throws(() => themeSongFileUrl('my song.mp3'), /unsafe/);
    assert.throws(() => safeStoredAudioName('id', 'notes.txt'), /unsupported/);

    const dir = tmp();
    const nested = path.join(dir, "Cole's Journal");
    fs.mkdirSync(nested);
    const src = path.join(nested, 'My Song #1.MP3');
    fs.writeFileSync(src, 'ID3fake');
    const store = new Store(path.join(dir, 'data'));
    const saved = store.importThemeSong(src);
    assert.match(saved.themeSong.file, /^[0-9a-f-]+\.mp3$/);
    assert.strictEqual(saved.themeSong.name, 'My Song #1.MP3');
    assert.strictEqual(fs.readFileSync(store.songPath(saved.themeSong.file), 'utf8'), 'ID3fake');
    const again = new Store(store.dir);
    assert.strictEqual(again.getSettings().themeSong.file, saved.themeSong.file);
    const playback = again.themeSongUrl(again.getSettings().themeSong.file);
    assert.strictEqual(playback, 'journal-media://theme/' + saved.themeSong.file);
    const escaped = store.songPath("..\\..\\Cole's Journal\\secret.mp3");
    const root = path.resolve(store.songDir);
    assert.strictEqual(path.basename(escaped), 'secret.mp3');
    assert.ok(path.resolve(escaped).startsWith(root + path.sep));
    assert.ok(store.songPath(saved.themeSong.file).startsWith(root));
  });
  console.log('Start screen library');
  await test('background paths with spaces, apostrophes, and backslashes become a safe URL', () => {
    const messy = "C:\\Users\\Cole\\AppData\\Roaming\\Cole's Journal\\Sunset #1.MP4";
    assert.strictEqual(audioExtension(messy), '.mp4');
    assert.strictEqual(backgroundKind(messy), 'video');
    assert.strictEqual(backgroundKind('C:\\Photos\\Dawn.JPEG'), 'image');
    assert.strictEqual(backgroundKind('/tmp/loop.GIF'), 'image');
    assert.strictEqual(safeStoredBackgroundName('abc-123', messy), 'abc-123.mp4');
    assert.strictEqual(backgroundFileUrl('abc-123.mp4'), 'journal-media://bg/abc-123.mp4');
    assert.ok(!/['\\ #%]/.test(backgroundFileUrl('abc-123.webm')));
    assert.strictEqual(backgroundFileUrl("..\\..\\Cole's Journal\\secret.png"), 'journal-media://bg/secret.png');
    assert.throws(() => backgroundFileUrl("Cole's pic.png"), /unsafe/);
    assert.throws(() => safeStoredBackgroundName('id', 'notes.txt'), /unsupported/);
  });
  await test('the library keeps the dock video, persists files, and will not delete the dock', () => {
    const dir = tmp();
    const nested = path.join(dir, "Cole's Journal");
    fs.mkdirSync(nested);
    const pic = path.join(nested, 'Dawn Photo.PNG');
    const clip = path.join(nested, 'Loop #2.mp4');
    fs.writeFileSync(pic, 'png');
    fs.writeFileSync(clip, 'mp4');
    const store = new Store(path.join(dir, 'data'));
    const saved = store.importBackgrounds([pic, clip, path.join(nested, 'missing.png'), path.join(nested, 'notes.txt')]);
    assert.strictEqual(saved.startScreen.mode, 'random');
    assert.strictEqual(saved.startScreen.items[0].id, 'default');
    assert.strictEqual(saved.startScreen.items[0].builtin, true);
    assert.strictEqual(saved.startScreen.items.length, 3);
    assert.strictEqual(saved.startScreen.items[1].kind, 'image');
    assert.strictEqual(saved.startScreen.items[1].name, 'Dawn Photo.PNG');
    assert.strictEqual(saved.startScreen.items[2].kind, 'video');
    assert.strictEqual(saved.startScreen.items[2].speed, 0.5);
    assert.strictEqual(fs.readFileSync(store.backgroundPath(saved.startScreen.items[1].file), 'utf8'), 'png');
    const again = new Store(store.dir);
    assert.strictEqual(again.getSettings().startScreen.items.length, 3);
    assert.strictEqual(again.backgroundUrl(again.getSettings().startScreen.items[2].file), 'journal-media://bg/' + again.getSettings().startScreen.items[2].file);
    const root = path.resolve(store.bgDir);
    const escaped = store.backgroundPath("..\\..\\Cole's Journal\\secret.mp4");
    assert.ok(path.resolve(escaped).startsWith(root + path.sep));
    const imageId = saved.startScreen.items[1].id;
    const kept = store.removeBackground('default');
    assert.ok(kept.startScreen.items.some(i => i.id === 'default'));
    const removed = store.removeBackground(imageId);
    assert.ok(!removed.startScreen.items.some(i => i.id === imageId));
    assert.strictEqual(fs.existsSync(path.join(store.bgDir, saved.startScreen.items[1].file)), false);
    const slowed = store.updateBackground(saved.startScreen.items[2].id, { speed: 0.25, enabled: false });
    const video = slowed.startScreen.items.find(i => i.id === saved.startScreen.items[2].id);
    assert.strictEqual(video.speed, 0.25);
    assert.strictEqual(video.enabled, false);
    const picked = store.setStartPrefs({ mode: 'selected', fit: 'fit', selectedId: video.id });
    assert.strictEqual(picked.startScreen.mode, 'selected');
    assert.strictEqual(picked.startScreen.fit, 'fit');
    assert.strictEqual(picked.startScreen.selectedId, video.id);
    assert.strictEqual(normalizeSpeed(0.3), 0.5);
    assert.strictEqual(normalizeSpeed(1), 1);
  });
  await test('random avoids the previous launch, selected stays put, and a failure tries another then the dock', () => {
    const items = [
      { id: 'default', builtin: true, kind: 'video', file: '', name: 'Dock', enabled: true, speed: 0.5 },
      { id: 'pic', builtin: false, kind: 'image', file: 'pic.png', name: 'pic', enabled: true, speed: 0.5 },
      { id: 'clip', builtin: false, kind: 'video', file: 'clip.mp4', name: 'clip', enabled: true, speed: 1 },
    ];
    const lib = { mode: 'random', fit: 'fill', selectedId: 'default', lastId: '', items };
    let last = '';
    const seen = [];
    for (const n of [0, 0.4, 0.9, 0, 0.4, 0.9]) {
      const pick = pickStartBackground({ ...lib, lastId: last }, () => n);
      if (last) assert.notStrictEqual(pick.id, last);
      seen.push(pick.id);
      last = pick.id;
    }
    assert.ok(new Set(seen).size >= 2);
    const selected = pickStartBackground({ ...lib, mode: 'selected', selectedId: 'clip', lastId: 'clip' }, () => 0);
    assert.strictEqual(selected.id, 'clip');
    const shuffled = nextShuffleBackground(lib, 'clip', () => 0);
    assert.notStrictEqual(shuffled.id, 'clip');
    const chain = fallbackChain({ ...lib, items: items.map(i => i.id === 'default' ? { ...i, enabled: false } : i) }, items[2]);
    assert.deepStrictEqual(chain.map(i => i.id), ['clip', 'pic', 'default']);
    const normalized = normalizeLibrary({ items: [{ id: 'pic', file: 'pic.png', kind: 'image', name: 'pic' }] });
    assert.strictEqual(normalized.items[0].id, 'default');
    assert.strictEqual(normalized.mode, 'random');
    assert.strictEqual(normalizeLibrary({ items: [{ id: 'nope', file: "Cole's pic.png" }] }).items.length, 1);
  });
  console.log('Entrance');
  await test('click, pointer, and any key enter once; repeats and a second event do not', () => {
    assert.strictEqual(shouldDismissEntrance({ type: 'click' }, false), true);
    assert.strictEqual(shouldDismissEntrance({ type: 'pointerdown' }, false), true);
    assert.strictEqual(shouldDismissEntrance({ type: 'mousedown' }, false), true);
    assert.strictEqual(shouldDismissEntrance({ type: 'keydown', key: 'Enter', repeat: false }, false), true);
    assert.strictEqual(shouldDismissEntrance({ type: 'keydown', key: 'a', repeat: false }, false), true);
    assert.strictEqual(shouldDismissEntrance({ type: 'keydown', key: ' ', repeat: true }, false), false);
    assert.strictEqual(shouldDismissEntrance({ type: 'click' }, true), false);
    assert.strictEqual(shouldDismissEntrance({ type: 'scroll' }, false), false);
  });
  await test('Esc returns to the start screen only when nothing is open, and Ctrl+W always does', () => {
    assert.strictEqual(shouldReturnToStart({ key: 'Escape', ctrlKey: false, metaKey: false }, false), true);
    assert.strictEqual(shouldReturnToStart({ key: 'Escape', ctrlKey: false, metaKey: false }, true), false);
    assert.strictEqual(shouldReturnToStart({ key: 'w', ctrlKey: true, metaKey: false }, true), true);
    assert.strictEqual(shouldReturnToStart({ key: 'w', ctrlKey: false, metaKey: true }, false), true);
    assert.strictEqual(shouldReturnToStart({ key: 'a', ctrlKey: false, metaKey: false }, false), false);
  });
  console.log('Futures journal');
  await test('MNQ long P&L uses the $2 point value and fees', () => {
    assert.strictEqual(futuresPnl({ instrument: 'MNQ', direction: 'long', entry: 21000, exit: 21010, qty: 2, fees: 4 }), 36);
    assert.strictEqual(futuresPnl({ instrument: 'MES', direction: 'short', entry: 5800, exit: 5790, qty: 1, fees: 0 }), 50);
    assert.strictEqual(rMultiple({ direction: 'long', entry: 100, stop: 90, exit: 120 }), 2);
    assert.strictEqual(sessionFromTime('09:40'), 'NY AM');
    assert.strictEqual(sessionFromTime('14:05'), 'NY PM');
  });
  await test('prop meters and CSV mapping keep a round trip', () => {
    const account = { id: 'a', balance: 50000, dailyLoss: 1000, trailingDrawdown: 2000, profitTarget: 3000, consistency: 0.5 };
    const logs = [
      { accountId: 'a', date: '2026-11-10', time: '09:30', pnl: 400 },
      { accountId: 'a', date: '2026-11-10', time: '10:00', pnl: -100 },
      { accountId: 'a', date: '2026-11-11', time: '09:30', pnl: 200 },
    ];
    const prop = propStatus(account, logs);
    assert.strictEqual(prop.totalPnl, 500);
    assert.ok(prop.ddLeft > 0);
    const csv = 'Symbol,Side,Qty,Entry Price,Exit Price,PnL\nMNQ,Buy,1,100,110,20\n';
    const parsed = parseCsv(csv);
    const map = suggestMap(parsed.headers);
    assert.strictEqual(map.instrument, 'Symbol');
    assert.strictEqual(map.direction, 'Side');
    const applied = applyCsvMap(parsed.rows, map, 'a');
    assert.strictEqual(applied.trades.length, 1);
    assert.strictEqual(applied.trades[0].direction, 'long');
    assert.strictEqual(report(logs).net, 500);
  });
  await test('v1.3 migration copies logs and settings before it writes anything new', () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'logs.json'), JSON.stringify([{ id: 'old', date: '2026-11-01', instrument: 'MNQ', direction: 'long', pnl: 10 }]));
    fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ splash: true, startScreen: { mode: 'random', items: [] }, theme: 'light', rules: [], mentors: ['AccurateTradez'] }));
    const store = new Store(dir);
    const bak = fs.readFileSync(path.join(dir, 'backups', 'logs.json.v130.bak'), 'utf8');
    assert.ok(bak.includes('old'));
    assert.ok(fs.existsSync(path.join(dir, 'backups', 'settings.json.v130.bak')));
    assert.strictEqual(store.listLogs()[0].instrument, 'MNQ');
    assert.strictEqual(store.getSettings().theme, 'light');
    assert.strictEqual(store.getSettings().rules.length, 0);
    assert.strictEqual(store.listAccounts().length, 0);
  });
  await test('gym days are stored apart from trades', () => {
    const dir = tmp();
    const logsPath = path.join(dir, 'logs.json');
    fs.writeFileSync(logsPath, JSON.stringify([{ id: 'old', date: '2026-11-01', instrument: 'MNQ', direction: 'long', pnl: 10 }]));
    const before = fs.readFileSync(logsPath, 'utf8');
    const store = new Store(dir);
    assert.throws(() => store.saveGymDay({ date: 'nope' }), /YYYY-MM-DD/);
    const saved = store.saveGymDay({
      date: '2026-12-03', start: '06:00', end: '07:30', hours: 9, notes: 'legs',
      meals: [
        { name: 'eggs', time: '08:00', calories: '420', protein: '32' },
        { name: '', time: '', calories: '', protein: '' },
        { name: 'rice', calories: 600, protein: 20 },
      ],
    });
    assert.strictEqual(saved.hours, 1.5);
    assert.strictEqual(saved.meals.length, 2);
    assert.strictEqual(saved.meals[0].name, 'eggs');
    assert.strictEqual(saved.meals[0].calories, 420);
    assert.strictEqual(saved.meals[0].protein, 32);
    const edited = store.saveGymDay({
      date: '2026-12-03', start: '06:00', end: '07:30', notes: 'legs',
      meals: [{ id: saved.meals[1].id, name: 'rice bowl', calories: 610, protein: 22 }],
    });
    assert.strictEqual(edited.meals.length, 1);
    assert.strictEqual(edited.meals[0].id, saved.meals[1].id);
    assert.strictEqual(edited.meals[0].name, 'rice bowl');
    assert.strictEqual(store.saveGymDay({ date: '2026-12-04', start: '22:00', end: '00:30' }).hours, 2.5);
    assert.strictEqual(store.saveGymDay({ date: '2026-12-06', hours: '1.25' }).hours, 1.25);
    const mealsOnly = store.saveGymDay({ date: '2026-12-05', meals: [{ name: 'shake', protein: 25 }] });
    assert.strictEqual(mealsOnly.hours, null);
    assert.strictEqual(mealsOnly.meals[0].calories, null);
    assert.strictEqual(store.saveGymDay({ date: '2026-12-04' }).removed, true);
    assert.strictEqual(store.listGym().some(d => d.date === '2026-12-04'), false);
    assert.strictEqual(fs.readFileSync(logsPath, 'utf8'), before);
    assert.strictEqual(store.listLogs()[0].id, 'old');
    assert.ok(!fs.readFileSync(path.join(dir, 'gym.json'), 'utf8').includes('MNQ'));
  });
  await test('built-in teaching stays on the three Accurate Tradez videos', () => {
    const root = path.join(__dirname, '..', 'src');
    const hits = [];
    const walk = (dir) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) walk(full);
        else if (/\.(js|html|css)$/.test(name)) {
          const text = fs.readFileSync(full, 'utf8');
          if (/Erik|eriksChecklist|How to Stop Pattern|erikVerdict|GxT|TTrades/.test(text)) hits.push(full);
        }
      }
    };
    walk(root);
    assert.deepStrictEqual(hits, []);
    assert.strictEqual(accurate.VIDEOS.M.id, '80j1W2haLRQ');
    assert.strictEqual(accurate.VIDEOS.R.id, '-JqGqGk8D4Y');
    assert.strictEqual(accurate.VIDEOS.B.id, 'xG3KVSNXdKE');
    const store = new Store(tmp());
    assert.deepStrictEqual(store.listPlaybook(), []);
    assert.strictEqual(store.createLog({ date: '2026-12-13', instrument: 'MNQ', direction: 'long' }).erikVerdict, undefined);
  });
  await test('office checklist and notes leave existing trades untouched', () => {
    assert.strictEqual(accurate.CHECKLIST.length, 14);
    assert.strictEqual(accurate.SEQUENCES.length, 4);
    assert.strictEqual(accurate.videoUrl('M', '1:08'), 'https://www.youtube.com/watch?v=80j1W2haLRQ&t=68s');
    assert.strictEqual(accurate.BACKTEST_LOG.inference, true);
    assert.ok(accurate.DIAGRAMS.every(d => d.id !== 'vshape' && d.id !== 'cisd'));
    const dir = tmp();
    const logsPath = path.join(dir, 'logs.json');
    fs.writeFileSync(logsPath, JSON.stringify([{ id: 'keep', date: '2026-11-01', instrument: 'MNQ', direction: 'long', pnl: 12 }]));
    fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ theme: 'dark', rules: [] }));
    const before = fs.readFileSync(logsPath, 'utf8');
    const store = new Store(dir);
    assert.strictEqual(store.getSettings().theme, 'dark');
    assert.strictEqual(fs.readFileSync(logsPath, 'utf8'), before);
    const day = store.saveChecklistDay({ date: '2026-12-28', checks: { daily: true, hunt: true }, noTrade: false, reason: '' });
    assert.strictEqual(day.checks.daily, true);
    store.saveChecklistDay({ date: '2026-12-29', checks: { daily: true }, noTrade: true, reason: 'no sequence' });
    const rows = store.listChecklist();
    assert.strictEqual(rows.length, 2);
    assert.strictEqual(rows.find(r => r.date === '2026-12-28').checks.hunt, true);
    assert.strictEqual(rows.find(r => r.date === '2026-12-29').noTrade, true);
    assert.strictEqual(store.getPlaybookNotes().text, '');
    assert.strictEqual(store.savePlaybookNotes('my note').text, 'my note');
    const pic = path.join(dir, 'chart.png');
    fs.writeFileSync(pic, Buffer.from('89504e470d0a1a0a', 'hex'));
    const shot = store.addConceptShot('sweep', pic);
    assert.strictEqual(store.listConceptShots().length, 1);
    assert.ok(fs.existsSync(path.join(dir, 'concept-shots', shot.file)));
    store.removeConceptShot(shot.id);
    assert.strictEqual(store.listConceptShots().length, 0);
    const log = store.createLog({
      date: '2026-12-29', instrument: 'ES', direction: 'short', entry: 100, exit: 90, stop: 104, qty: 1,
      followedPlan: true, sequence: "Previous day's high or low after Previous session or 6-hour",
      checklist: { date: '2026-12-29', checks: { daily: true }, noTrade: false, reason: '' },
      screenshots: [],
    });
    assert.strictEqual(log.followedPlan, true);
    assert.strictEqual(log.checklist.date, '2026-12-29');
    assert.strictEqual(log.resultR, 2.5);
    assert.strictEqual(store.listLogs().find(l => l.id === 'keep').pnl, 12);
    assert.ok(!fs.readFileSync(path.join(dir, 'checklist.json'), 'utf8').includes('MNQ'));
  });
  await test('streaks, month R, holidays, and New York month boundaries', () => {
    assert.strictEqual(desk.isMarketDay('2026-12-25'), false);
    assert.strictEqual(desk.isMarketDay('2026-12-26'), false);
    assert.strictEqual(desk.isMarketDay('2026-12-28'), true);
    assert.strictEqual(desk.validR({ direction: 'long', entry: 100, stop: 96, exit: 108 }), 2);
    assert.strictEqual(desk.validR({ direction: 'long', entry: 100, exit: 108 }), null);
    const now = new Date('2026-12-01T03:00:00Z'); // still November 30 in New York
    const month = desk.monthReport([
      { id: 'nov', date: '2026-11-30', direction: 'long', entry: 10, stop: 8, exit: 14 },
      { id: 'dec', date: '2026-12-01', direction: 'long', entry: 10, stop: 8, exit: 12 },
      { id: 'bad', date: '2026-11-28', direction: 'short', entry: 10, exit: 8 },
    ], now);
    assert.strictEqual(month.month, '2026-11');
    assert.strictEqual(month.r, 2);
    assert.deepStrictEqual(month.flagged, ['bad']);
    const days = [
      { date: '2026-12-28', prepDone: true, reviewDone: true, noTrade: true },
      { date: '2026-12-29', prepDone: true, reviewDone: true, noTrade: false },
    ];
    const trades = [
      { id: 'a', date: '2026-12-29', followedPlan: true, pnl: 20, direction: 'long', entry: 10, stop: 9, exit: 12 },
    ];
    const streak = desk.ruleStreak(trades, days, new Date('2026-12-29T18:00:00Z'));
    assert.strictEqual(streak.current, 2);
    const broken = desk.ruleStreak(trades.concat([{ id: 'b', date: '2026-12-29', followedPlan: false, offPlan: true, pnl: -5 }]), days, new Date('2026-12-29T18:00:00Z'));
    assert.strictEqual(broken.current, 0);
    const wins = desk.winStreak([
      { date: '2026-12-24', pnl: 10 },
      { date: '2026-12-28', pnl: 4 },
      { date: '2026-12-29', pnl: -1 },
    ]);
    assert.strictEqual(wins.best, 2);
    assert.strictEqual(wins.current, 0);
    const edited = desk.winStreak([{ date: '2026-12-24', pnl: 10 }, { date: '2026-12-28', pnl: 4 }]);
    assert.strictEqual(edited.current, 2);
    assert.strictEqual(typeof desk.processXp, 'undefined');
  });
  await test('account cash totals follow expenses, fees, payouts, edits, and deletes', () => {
    const cash = require('../src/cash-math');
    const dir = tmp();
    const store = new Store(dir);
    const acct = store.saveAccount({ nickname: 'DEMO eval', firm: 'Demo firm', size: 50000, balance: 50800, profitTarget: 3000, drawdownLimit: 2000, drawdownType: 'static', stage: 'evaluation', current: true, startDate: '2026-12-01' });
    store.saveExpense({ accountId: acct.id, accountName: acct.nickname, date: '2026-12-02', category: 'evaluation', amount: 150, note: 'DEMO' });
    store.saveExpense({ accountId: '', date: '2026-12-03', category: 'data', amount: 40, note: 'DEMO data' });
    const fee = store.saveFee({ accountId: acct.id, accountName: acct.nickname, startMonth: '2026-11', amount: 100, category: 'subscription' });
    store.savePayout({ accountId: acct.id, accountName: acct.nickname, date: '2026-12-10', amount: 500, note: 'DEMO' });
    let report = cash.cashReport({ expenses: store.listExpenses(), payouts: store.listPayouts(), fees: store.listFees() }, '2026-12');
    assert.strictEqual(report.spent, 150 + 40 + 200);
    assert.strictEqual(report.payouts, 500);
    assert.strictEqual(report.net, 110);
    assert.strictEqual(report.byAccount[acct.id].spent, 350);
    assert.strictEqual(report.byMonth['2026-12'].spent, 290);
    store.saveFee({ ...fee, stoppedMonth: '2026-11' });
    report = cash.cashReport({ expenses: store.listExpenses(), payouts: store.listPayouts(), fees: store.listFees() }, '2026-12');
    assert.strictEqual(report.spent, 150 + 40 + 100);
    const progress = cash.accountProgress(acct);
    assert.strictEqual(progress.toTarget, 800);
    assert.strictEqual(progress.room, 2800);
    assert.strictEqual(progress.floor, 48000);
    store.createLog({ date: '2026-12-11', instrument: 'ES', direction: 'long', accountId: acct.id, entry: 10, stop: 9, exit: 12 });
    store.deleteAccount(acct.id);
    assert.strictEqual(store.listAccounts().length, 0);
    assert.strictEqual(store.listLogs().length, 1);
    assert.strictEqual(store.listExpenses().length, 2);
    store.deleteExpense(store.listExpenses()[0].id);
    report = cash.cashReport({ expenses: store.listExpenses(), payouts: store.listPayouts(), fees: store.listFees() }, '2026-12');
    assert.strictEqual(report.spent, 40 + 100);
    const backup = path.join(dir, 'backups', 'before-rebuild-demo');
    fs.mkdirSync(backup, { recursive: true });
    fs.writeFileSync(path.join(backup, 'accounts.json'), JSON.stringify([{ id: 'old-a', name: 'Old 50k', broker: 'Demo', balance: 50000 }]));
    fs.writeFileSync(path.join(backup, 'logs.json'), JSON.stringify([{ id: 'old-trade' }]));
    const imported = store.importBackupAccounts(backup);
    assert.strictEqual(imported.length, 1);
    assert.strictEqual(imported[0].nickname, 'Old 50k');
    assert.strictEqual(store.listLogs().some(l => l.id === 'old-trade'), false);
  });
  await test('several accounts can stay current and old current flags carry over', () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'accounts.json'), JSON.stringify([
      { id: 'keep', nickname: 'Kept 50k', firm: 'Demo', size: 50000, balance: 50000, current: true, stage: 'evaluation' },
    ]));
    const store = new Store(dir);
    assert.strictEqual(store.listAccounts()[0].current, true);
    const second = store.saveAccount({ nickname: 'DEMO second', firm: 'Demo firm', size: 25000, balance: 25000, current: true, stage: 'funded' });
    const rows = store.listAccounts();
    assert.strictEqual(rows.filter(a => a.current).length, 2);
    assert.strictEqual(rows.find(a => a.id === 'keep').current, true);
    store.saveAccount({ ...second, current: false });
    assert.strictEqual(store.listAccounts().filter(a => a.current).length, 1);
    assert.strictEqual(store.listAccounts().find(a => a.id === second.id).current, false);
  });
  await test('drawdown room follows static, trailing, and missing inputs', () => {
    const cash = require('../src/cash-math');
    const unset = cash.accountProgress({ size: 50000, balance: 50800, drawdownLimit: 2000 });
    assert.strictEqual(unset.room, null);
    const missingStatic = cash.accountProgress({ drawdownType: 'static', balance: 50800, drawdownLimit: 2000 });
    assert.strictEqual(missingStatic.room, null);
    const stat = cash.accountProgress({ drawdownType: 'static', size: 50000, balance: 50800, drawdownLimit: 2000 });
    assert.strictEqual(stat.floor, 48000);
    assert.strictEqual(stat.room, 2800);
    const missingTrail = cash.accountProgress({ drawdownType: 'trailing', balance: 51200, drawdownLimit: 2000 });
    assert.strictEqual(missingTrail.room, null);
    const trail = cash.accountProgress({ drawdownType: 'trailing', balance: 51200, highBalance: 52000, drawdownLimit: 2000 });
    assert.strictEqual(trail.floor, 50000);
    assert.strictEqual(trail.room, 1200);
    const locked = cash.accountProgress({ drawdownType: 'trailing', balance: 51200, highBalance: 53000, drawdownLimit: 2000, trailStop: 50000 });
    assert.strictEqual(locked.floor, 50000);
    assert.strictEqual(locked.room, 1200);
    const stillTrailing = cash.accountProgress({ drawdownType: 'trailing', balance: 51200, highBalance: 51500, drawdownLimit: 2000, trailStop: 50000 });
    assert.strictEqual(stillTrailing.floor, 49500);
    assert.strictEqual(stillTrailing.room, 1700);
  });
  await test('fresh start backs up, resets once, restores, and leaves data alone if the copy fails', () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'logs.json'), JSON.stringify([{ id: 'old', pnl: 3 }]));
    fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ theme: 'dark' }));
    fs.mkdirSync(path.join(dir, 'screenshots'));
    fs.writeFileSync(path.join(dir, 'screenshots', 'a.png'), 'img');
    const first = fresh.runFreshStart(dir, new Date('2026-12-29T12:00:00Z'));
    assert.strictEqual(first.status, 'reset');
    assert.ok(fs.existsSync(path.join(first.backup, 'logs.json')));
    assert.ok(fs.existsSync(path.join(first.backup, 'screenshots', 'a.png')));
    assert.ok(fs.existsSync(path.join(first.backup, 'VERIFIED')));
    assert.strictEqual(fs.existsSync(path.join(dir, 'logs.json')), false);
    const second = fresh.runFreshStart(dir, new Date('2026-12-29T13:00:00Z'));
    assert.strictEqual(second.status, 'already');
    const restored = fresh.restoreBackup(dir, first.backup);
    assert.strictEqual(restored.ok, true);
    assert.ok(fs.readFileSync(path.join(dir, 'logs.json'), 'utf8').includes('old'));
    assert.ok(fs.existsSync(first.backup));
    const bad = tmp();
    fs.writeFileSync(path.join(bad, 'logs.json'), 'keep-me');
    const original = fs.cpSync;
    fs.cpSync = () => { throw new Error('disk full'); };
    let failed;
    try { failed = fresh.runFreshStart(bad, new Date('2026-12-29T14:00:00Z')); }
    finally { fs.cpSync = original; }
    assert.strictEqual(failed.status, 'failed');
    assert.strictEqual(fs.readFileSync(path.join(bad, 'logs.json'), 'utf8'), 'keep-me');
    const resume = tmp();
    const backup = path.join(resume, 'backups', 'before-rebuild-resume');
    fs.mkdirSync(backup, { recursive: true });
    fs.writeFileSync(path.join(backup, 'VERIFIED'), 'ok');
    fs.writeFileSync(path.join(backup, 'logs.json'), 'saved');
    fs.writeFileSync(path.join(resume, 'logs.json'), 'live');
    const resumed = fresh.runFreshStart(resume, new Date('2026-12-29T15:00:00Z'));
    assert.strictEqual(resumed.status, 'reset');
    assert.strictEqual(resumed.resumed, true);
    assert.strictEqual(fs.existsSync(path.join(resume, 'logs.json')), false);
    assert.strictEqual(fs.readFileSync(path.join(backup, 'logs.json'), 'utf8'), 'saved');
    const old = tmp();
    fs.writeFileSync(path.join(old, 'logs.json'), JSON.stringify([{ id: 'kept', instrument: 'MNQ' }]));
    fs.writeFileSync(path.join(old, 'erik.json'), JSON.stringify({ checks: { old: true } }));
    fs.writeFileSync(path.join(old, 'playbook.json'), JSON.stringify([{ id: 'gxt', name: 'GxT' }]));
    const backed = fresh.runFreshStart(old, new Date('2026-12-29T16:00:00Z'));
    assert.strictEqual(backed.status, 'reset');
    const backupErik = fs.readFileSync(path.join(backed.backup, 'erik.json'), 'utf8');
    const restoredOld = fresh.restoreBackup(old, backed.backup);
    assert.strictEqual(restoredOld.ok, true);
    assert.ok(fs.readFileSync(path.join(old, 'logs.json'), 'utf8').includes('kept'));
    assert.strictEqual(fs.readFileSync(path.join(backed.backup, 'erik.json'), 'utf8'), backupErik);
    const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'index.html'), 'utf8');
    const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'app.js'), 'utf8');
    assert.ok(!html.includes('eriksChecklist'));
    assert.ok(!app.includes('Erik'));
    const live = new Store(old);
    assert.strictEqual(live.listLogs()[0].id, 'kept');
  });
  console.log(`\n${passed} tests passed`);
})().catch(e => { console.error('FAILED:', e); process.exit(1); });
