/* Browser regression tests (v1.0.58 bug hunt). Run: node tests/run.cjs
   Every test runs at 390px (phone) and 1280px (computer). ONLY=text runs only the tests whose name contains it.
   APP=versions/guitar-chord-sheet-v1.0.57.html runs them on an older version (they fail there: that is the bug). */
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const T = require('./lib.cjs');
const C = (name, frets, base = 1, more = {}) => ({ id: 'id' + name, name, base, frets, ...more });
const CMAJ = C('C', [-1, 3, 2, 0, 1, 0]), AM = C('Am', [-1, 0, 2, 2, 1, 0]);
const eq = assert.deepStrictEqual, tests = [], test = (name, fn) => tests.push([name, fn]);
const plain = x => x.replace(/♯/g, '#').replace(/♭/g, 'b');

/* ---- spelling by the circle of fifths ---- */
for (const minor of [false, true]) test(`transpose: all 12 ${minor ? 'minor' : 'major'} keys, from every key, up and down`, async h => {
  const keys = minor ? T.MIN : T.MAJ, bad = new Set();
  for (const from of keys) {
    await h.seed({ chart: T.chart(T.keyChords(from, minor)) }); await h.tab('chart');
    const out = await h.p.evaluate(() => {
      document.querySelector('#chartPanel [data-tr-open]').click();
      const read = () => [...document.querySelectorAll('#chartView text')].map(t => t.textContent).filter(x => /^[A-G]/.test(x)).slice(1), res = {};
      for (const d of [1, -1]) { for (let i = 1; i <= 11; i++) { document.querySelector(`[data-tr=tr][data-d="${d}"]`).click(); res[d * i] = read(); } document.querySelector('[data-tr=reset]').click(); }
      res[0] = read(); return res;
    });
    for (const [k, names] of Object.entries(out)) {
      const to = keys[(T.pcOf(from) + +k + 12) % 12], want = T.keyChords(to, minor);
      names.forEach((n, i) => { if (plain(n) !== want[i]) bad.add(`${to}${minor ? 'm' : ''}: ${plain(n)} → ${want[i]}`); });
      eq(names.length, want.length);
    }
  }
  eq([...bad], []);
});
test('transpose: a song is spelled the same whatever key it was written in, also when the key is not clear', async h => {
  for (const [src, key, want] of [['A C D F', 0, 'Bb Db Eb Gb'], ['C F', 1, 'Db Gb']]) {
    const names = src.split(' ').map((n, i) => n + (!key && !i ? 'm' : '')), all = new Set();
    for (const from of [9, 0, 2, 4, 7, 5, 10]) {
      await h.seed({ chart: T.chart(names) }); await h.tab('chart'); await h.p.click('#chartPanel [data-tr-open]');
      const step = n => h.p.evaluate(k => { for (let i = 0; i < Math.abs(k); i++) document.querySelector(`[data-tr=tr][data-d="${k > 0 ? 1 : -1}"]`).click(); }, n);
      await step((from + 12) % 12); const typed = h.names(await h.ls());               // the same song, written in another key
      await h.seed({ chart: T.chart(typed) }); await h.tab('chart'); await h.p.click('#chartPanel [data-tr-open]'); await step(from ? 1 - from : 1);
      all.add(h.names(await h.ls()).map(n => n.replace(/m$/, '')).join(' '));
    }
    eq([...all], [want]);
  }
});
test('transpose: borrowed chords are flat in sharp keys too, passing dims stay sharp, G#m stays G#m', async h => {
  const go = async (list, n) => { await h.seed({ chart: T.chart(list) }); await h.tab('chart'); await h.p.click('#chartPanel [data-tr-open]'); for (let i = 0; i < n; i++) await h.p.click('[data-tr=tr][data-d="1"]'); return h.names(await h.ls()).join(' '); };
  const major = ['C', 'Ab', 'Bb', 'Eb', 'Db', 'Ab/C', 'F', 'G7', 'C'];
  eq(await go(major, 2), 'D Bb C F Eb Bb/D G A7 D'); eq(await go(major, 7), 'G Eb F Bb Ab Eb/G C D7 G');
  eq(await go(major, 9), 'A F G C Bb F/A D E7 A'); eq(await go(major, 4), 'E C D G F C/E A B7 E');
  eq(await go(['C', 'C#dim', 'Dm', 'F#dim', 'G7', 'C'], 2), 'D D#dim Em G#dim A7 D');
  eq(await go(['Am', 'C#m', 'F', 'E7', 'Am'], 7), 'Em G#m C B7 Em');
  eq(await go(['Am', 'Ab', 'G', 'E7', 'Am'], 2), 'Bm Bb A F#7 Bm');
});
test('transpose: the chord sheet is spelled like the chart, and comes back to the original shape', async h => {
  await h.seed({ chords: [C('Dm', [-1, -1, 0, 2, 3, 1]), C('A/C#', [-1, 4, 2, 2, 2, 0]), C('Bb', [-1, 1, 3, 3, 3, 1])] }); await h.tab('sheet');
  await h.p.click('#sheetPanel [data-tr-open]'); await h.p.click('[data-tr=tr][data-d="1"]');
  eq((await h.ls()).chords.map(c => c.name), ['Ebm', 'Bb/D', 'Cb']);
  for (let i = 0; i < 2; i++) await h.p.click('[data-tr=tr][data-d="-1"]');
  eq((await h.ls()).chords.map(c => c.name), ['C#m', 'G#/B#', 'A']);
  await h.p.click('[data-tr=reset]');
  eq((await h.ls()).chords.map(c => [c.name, c.frets.join()]), [['Dm', '-1,-1,0,2,3,1'], ['A/C#', '-1,4,2,2,2,0'], ['Bb', '-1,1,3,3,3,1']]);
});
test('notes row is spelled by the chord', async h => {
  await h.seed({}); const want = { D: 'D A D F#', E: 'E B E G# B E', A: 'A E A C# E', 'F#m': 'F# C# F# A C# F#', Gb: 'Gb Db Gb Bb Db Gb', Ebm: 'Eb Bb Eb Gb Bb', C7: 'C E Bb C E', Cm: 'C G C Eb G' };
  await h.tab('editor');
  for (const [q, notes] of Object.entries(want)) { await h.p.fill('#searchInput', q); await h.p.click('#searchBtn'); eq((await h.p.innerText('#notesRow span')).split(' · ').join(' '), notes, q); }
});
test('♯/♭ switch: back to ♭ follows the key (Gb and Cb in Ebm), chart and sheet stay the same, original shape kept', async h => {
  const flip = () => h.p.evaluate(() => document.querySelector('[data-acc-toggle]').click());
  await h.seed({ chords: [C('Ebm', [-1, 1, 3, 3, 2, 1], 6), C('Gb', [2, 4, 4, 3, 2, 2]), C('Cb', [-1, 2, 4, 4, 4, 2]), C('Abm', [4, 6, 6, 4, 4, 4])], chart: T.chart(['Ebm', 'Gb', 'Cb', 'Abm', 'Ebm']) });
  await flip(); let st = await h.ls();
  eq(st.chords.map(c => c.name), h.names(st).slice(0, 4));
  await flip(); st = await h.ls();
  eq(st.chords.map(c => c.name), ['Ebm', 'Gb', 'Cb', 'Abm']); eq(h.names(st), ['Ebm', 'Gb', 'Cb', 'Abm', 'Ebm']);
  await h.seed({ chords: [C('G', [3, 2, 0, 0, 3, 3])] }); await h.tab('sheet');
  await h.p.click('#sheetPanel [data-tr-open]'); await h.p.click('[data-tr=tr][data-d="1"]'); await flip(); await h.p.click('[data-tr=reset]');
  st = await h.ls(); eq([st.chords[0].name, st.chords[0].frets.join()], ['G', '3,2,0,0,3,3']);
});
test('♯/♭ switch: a borrowed Bb in D major stays Bb', async h => {
  await h.seed({ chart: T.chart(['D', 'Bb', 'C', 'D', 'F#m']) });
  for (let i = 0; i < 2; i++) await h.p.evaluate(() => document.querySelector('[data-acc-toggle]').click());
  eq(h.names(await h.ls()), ['D', 'Bb', 'C', 'D', 'F#m']);
});
test('easy version keeps the sound of a song that already has a capo', async h => {
  await h.seed({ chart: T.chart(['F', 'Bb', 'C', 'F'], { capo: 3 }) }); await h.tab('chart');
  await h.p.click('#chartPanel [data-tr-open]'); await h.p.click('[data-tr=easy]');
  const capo = +(await h.p.locator('.tr-st b').nth(1).innerText()), st = await h.ls();
  eq(h.names(st).map(n => (T.pcOf(n.match(/^[A-G][#b]?/)[0]) + capo) % 12), ['F', 'Bb', 'C', 'F'].map(n => (T.pcOf(n) + 3) % 12));
  await h.p.click('[data-tr=easy]'); eq(h.names(await h.ls()), ['F', 'Bb', 'C', 'F']); eq(await h.p.locator('.tr-st b').nth(1).innerText(), '3');
});

/* ---- work is not lost or mixed ---- */
test('refresh right after typing keeps the change', async h => {
  await h.seed({}); await h.tab('sheet'); await h.p.fill('#titleInput', 'My Song'); await h.p.reload(); eq(await h.p.inputValue('#titleInput'), 'My Song');
});
test('undo back to another song, then save: the opened page is not overwritten', async h => {
  await h.seed({ chords: [CMAJ] }, [{ id: 'x', title: '', subtitle: '', cols: 3, chords: [AM], chart: T.chart(['']), updated: 1 }]); await h.tab('sheet');
  await h.p.click('#libraryBtn'); await h.p.click('[data-lib-open]'); await h.p.keyboard.press('Control+z'); await h.p.click('#sheetPanel [data-sheet-act=save]');
  eq((await h.lib()).map(e => e.chords.map(c => c.name).join()).sort(), ['Am', 'C']);
  await h.p.click('#sheetPanel [data-sheet-act=save]'); eq((await h.lib()).length, 2);
});
test('opening a page without a chart does not bring the last song\'s chart, title or capo', async h => {
  await h.seed({ title: 'Old', chart: T.chart(['C', 'G'], { title: 'Old', capo: 3, tr: 2, trS: 2 }) }, [{ id: 'x', title: 'New', subtitle: '', cols: 3, chords: [AM], updated: 1 }]); await h.tab('sheet');
  await h.p.click('#libraryBtn'); await h.p.click('[data-lib-open]'); const st = await h.ls();
  eq([await h.p.locator('#capoLine').textContent(), st.chart.title, h.names(st), st.chart.trS || 0], ['', '', [], 0]);
});
test('new sheet with an empty chart starts without the old title, capo and transposition', async h => {
  await h.seed({ title: 'Old', chords: [AM], chart: T.chart(['', ''], { title: 'Old', capo: 3, tr: 2, trS: 2, style: 'jazz' }) }); await h.tab('sheet');
  for (let i = 0; i < 2; i++) await h.p.click('#sheetPanel [data-sheet-act=new]');
  await h.p.fill('#quickAddInput', 'C'); await h.p.click('#quickAddBtn'); await h.p.click('#sheetPanel [data-sheet-act=save]'); const st = await h.ls();
  eq([await h.p.locator('#capoLine').textContent(), await h.p.inputValue('#titleInput'), st.chart.trS || 0, st.chart.style], ['', '', 0, 'jazz']);
});
test('new sheet clears the sheet and the chart, from both buttons; one undo brings them back', async h => {
  for (const act of ['new', 'newPage']) {
    await h.seed({ title: 'Old', chords: [AM], chart: T.chart(['Am', 'G'], { title: 'Old', capo: 2, style: 'modern' }) }); await h.tab('sheet');
    const btn = act === 'new' ? '#sheetPanel [data-sheet-act=new]' : '#libModal [data-sheet-act=newPage]'; if (act === 'newPage') await h.p.click('#libraryBtn');
    await h.p.click(btn); eq(h.names(await h.ls()), ['Am', 'G']);                    // the first tap only asks
    await h.p.click(btn); let st = await h.ls(); eq([st.title, st.chart.title, st.chords.length, h.names(st), st.chart.capo || 0, st.chart.style], ['', '', 0, [], 0, 'modern']);
    await h.p.keyboard.press('Control+z'); st = await h.ls(); eq([st.title, st.chords.length, h.names(st)], ['Old', 1, ['Am', 'G']]);
  }
});
test('a new chart does not overwrite the saved page; undo connects it again', async h => {
  const saved = { title: 'Old', subtitle: 'X', cols: 3, chords: [AM], chart: T.chart(['Am', 'G'], { title: 'Old', artist: 'X' }) };
  await h.seed({ ...saved, sheetId: 'p1' }, [{ id: 'p1', ...saved, updated: 1 }]); await h.tab('chart');
  for (let i = 0; i < 2; i++) await h.p.click('#chNewBtn');
  let st = await h.ls(); eq([st.sheetId, st.title, st.subtitle, st.chords.length], [null, '', '', 1]);
  await h.p.keyboard.press('Control+z'); st = await h.ls(); eq([st.sheetId, st.title, h.names(st)], ['p1', 'Old', ['Am', 'G']]);
  for (let i = 0; i < 2; i++) await h.p.click('#chNewBtn');
  await h.p.evaluate(() => document.querySelector('#chartPanel [data-sheet-act=save], [data-sheet-act=save]').click());
  const lib = await h.lib(); eq(lib.length, 2); eq(h.names(lib.find(x => x.id === 'p1')), ['Am', 'G']);
  await h.seed({ title: 'Only sheet', chords: [AM], chart: T.chart([''], { title: 'Only sheet' }), sheetId: 'p1' }, [{ id: 'p1', ...saved, updated: 1 }]); await h.tab('chart');
  for (let i = 0; i < 2; i++) await h.p.click('#chNewBtn');
  st = await h.ls(); eq([st.sheetId, st.title], ['p1', 'Only sheet']);                 // an empty chart had nothing to lose
});
test('a refresh comes back to the same tab; the student page is not affected', async h => {
  for (const tab of ['chart', 'sheet', 'editor']) {
    await h.seed({ chords: [AM], chart: T.chart(['Am', 'G']) }); if (await h.p.isVisible(`[data-tab=${tab}]`)) await h.p.click(`[data-tab=${tab}]`); else await h.tab(tab);
    await h.p.reload(); eq(await h.p.isVisible('#chartView svg'), tab === 'chart'); eq(await h.p.isVisible(`#${tab}Panel`), true);
  }
  await h.tab('chart'); await h.p.goto(h.url + '?student=1'); eq([await h.p.isVisible('#sheetPanel'), await h.p.isVisible('#chartPanel')], [true, false]);
});
test('English title and the export background buttons are not cut', async h => {
  await h.seed({ lang: 'en', chords: [AM] }); await h.tab('sheet');
  eq(await h.p.evaluate(() => { document.querySelectorAll('.exp-theme').forEach(b => { for (let x = b; x; x = x.parentElement) x.classList.remove('hidden'); }); return ['header h1', '.exp-theme button'].flatMap(q => [...document.querySelectorAll(q)]).filter(x => x.scrollWidth > x.clientWidth || x.scrollHeight > x.clientHeight + 1).map(x => x.textContent.trim()); }), []);
  eq(await h.p.evaluate(() => document.querySelector('header h1').parentElement.getBoundingClientRect().height <= 56), true);
});
test('a deleted title stays deleted after saving', async h => {
  await h.seed({ title: 'A', subtitle: 'B', chords: [CMAJ], chart: T.chart(['C'], { title: 'A', artist: 'B' }) }); await h.tab('sheet');
  await h.p.fill('#titleInput', ''); await h.p.fill('#subtitleInput', ''); await h.p.click('#sheetPanel [data-sheet-act=save]');
  eq([await h.p.inputValue('#titleInput'), await h.p.inputValue('#subtitleInput'), (await h.lib())[0].title], ['', '', '']);
  await h.tab('chart'); await h.p.click('.chit[data-k=head]'); await h.p.fill('[data-chf=title]', 'New'); await h.p.click('#chSheetClose'); await h.p.click('#chToSheet'); eq((await h.ls()).title, 'New');
});
test('save, change, open again: sheet and chart come back whole', async h => {
  const song = h.song(); await h.seed(song); await h.tab('sheet'); await h.p.click('#sheetPanel [data-sheet-act=save]');
  await h.p.click('#libraryBtn'); for (let i = 0; i < 2; i++) await h.p.click('#libModal [data-sheet-act=newPage]'); eq((await h.ls()).chords, []);
  await h.tab('sheet'); await h.p.click('#libraryBtn'); await h.p.click('[data-lib-open]'); h.same(await h.ls(), song);
});
test('broken files are refused with a message and change nothing', async h => {
  await h.seed({ title: 'Mine', chords: [CMAJ] }); await h.tab('sheet');
  for (const c of ['{bad', '{}', '{"chords":[null]}', '{"chords":[],"chart":{"sections":[null]}}']) {
    await h.p.evaluate(() => (document.querySelector('#toast').textContent = '')); await h.p.setInputFiles('#impFileIn', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(c) });
    await h.p.waitForFunction(() => document.querySelector('#toast').textContent); assert.match(await h.p.innerText('#toast'), /לא ניתן לקרוא/, c); eq((await h.ls()).title, 'Mine');
  }
  await h.p.setInputFiles('#impFileIn', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from('{"title":5,"chords":[],"chart":{"title":7,"sections":[{"name":"A","bars":[null,{"c":[null,{"n":"C"}]}]}]}}') });
  await h.p.waitForTimeout(200); eq((await h.ls()).title, '5');
}, true);

/* ---- editor, sheet and chart ---- */
test('make a chord, edit it, update it', async h => {
  await h.seed({}); await h.tab('editor'); await h.p.fill('#searchInput', 'Am'); await h.p.click('#searchBtn'); await h.p.click('#addBtn'); await h.tab('sheet'); await h.p.click('.chord-card'); await h.p.click('[data-act=edit]');
  await h.p.click('#editorBoard .hit[data-s="4"][data-f="1"]'); eq(await h.p.inputValue('#nameInput'), 'Asus2');
  await h.p.click('#addBtn'); const st = await h.ls(); eq(st.chords.map(c => [c.name, c.frets.join()]), [['Asus2', '-1,0,2,2,0,0']]);
});
test('empty input is ignored everywhere', async h => {
  await h.seed({}); await h.tab('editor'); await h.p.fill('#searchInput', '   '); await h.p.click('#searchBtn'); await h.tab('sheet'); await h.p.click('#quickAddBtn'); await h.p.click('#exportBtn'); await h.p.click('#exportStudentBtn');
  eq(await h.p.innerText('#toast'), 'אין אקורדים בדף'); eq((await h.ls() || { chords: [] }).chords, []);
});
test('quick add keeps the cursor when a chord was selected', async h => {
  await h.seed({ chords: [CMAJ] }); await h.tab('sheet'); await h.p.click('.chord-card'); await h.p.click('#quickAddInput');
  eq(await h.p.evaluate(() => document.activeElement.id), 'quickAddInput'); await h.p.keyboard.type('Gb'); await h.p.keyboard.press('Enter'); eq((await h.ls()).chords.map(c => c.name), ['C', 'Gb']);
});
test('repeats and endings: set, saved, undone', async h => {
  await h.seed({ chart: T.chart(['C', 'G', 'Am', 'F']) }); await h.tab('chart');
  for (const [b, k] of [[0, 'rs'], [2, 'v1'], [2, 're'], [3, 'v2'], [3, 'fin']]) { await h.bar(b); await h.p.click(`[data-krep=${k}]`); }
  let bs = (await h.ls()).chart.sections[0].bars; eq([bs[0].rs, bs[2].v, bs[2].re, bs[3].v, bs[3].fin], [true, 1, true, 2, true]);
  await h.p.keyboard.press('Control+z'); bs = (await h.ls()).chart.sections[0].bars; eq(!!bs[3].fin, false);
  await h.p.reload(); await h.tab('chart'); eq(await h.p.evaluate(() => ['1.', '2.'].every(x => [...document.querySelectorAll('#chartView text')].some(t => t.textContent === x))), true);
});
test('a key that writes nothing on an empty beat leaves no trace', async h => {
  await h.seed({ chart: T.chart(['C', 'G']) }); await h.tab('chart');
  for (const k of ['[data-kacc="#"]', '[data-ksuf="m"]', '[data-kact=bass]']) { await h.bar(0); await h.p.click('[data-kact=next]'); await h.p.click(k); eq((await h.ls()).chart.sections[0].bars[0].c.length, 1, k); await h.p.click('[data-kclose]'); }
  await h.bar(0); await h.p.click('[data-kact=next]'); await h.p.keyboard.press('G'); await h.p.keyboard.press('Backspace'); eq((await h.ls()).chart.sections[0].bars[0].c.length, 1);
  await h.p.click('[data-kroot=G]'); await h.p.click('[data-kacc=b]'); await h.p.click('[data-ksuf="m7"]'); await h.p.click('[data-kact=bass]'); await h.p.click('[data-kroot=D]'); await h.p.click('[data-kacc=b]');
  eq((await h.ls()).chart.sections[0].bars[0].c.map(c => c.n), ['C', 'Gbm7/Db']);
});
test('a Hebrew key does not spoil a chord name', async h => {
  await h.seed({ chart: T.chart(['C', 'G']) }); await h.tab('chart'); await h.bar(0);
  await h.p.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ב', code: 'KeyC', bubbles: true }))); await h.p.keyboard.press('7'); eq(h.names(await h.ls()), ['C7', 'G']);
});
test('closing the keyboard clears a multi-bar selection; the right-click menu works after it', async h => {
  await h.seed({ chart: T.chart(['C', 'G', 'Am', 'F']) }); await h.tab('chart'); await h.bar(0); await h.bar(2, { shiftKey: true }); await h.p.click('[data-kclose]');
  eq(await h.p.locator('#chartView rect[stroke="#60a5fa"]').count(), 0);
  await h.p.evaluate(() => document.querySelector('#chartView .chit[data-b="1"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 150, clientY: 250 }))); await h.p.click('[data-ctx=del]');
  eq(h.names(await h.ls()), ['C', 'Am', 'F']);
});
test('undo with a panel open: section panel closes, transpose panel shows the current number', async h => {
  await h.seed({ chart: T.chart(['C', 'G', 'Am', 'F']) }); await h.tab('chart'); await h.bar(2); await h.p.click('[data-kact=section]'); await h.p.evaluate(() => document.activeElement.blur()); await h.p.keyboard.press('Control+z');
  eq(await h.p.isVisible('#chSheet'), false); eq((await h.ls()).chart.sections.length, 1);
  await h.p.click('#chartPanel [data-tr-open]'); await h.p.click('[data-tr=tr][data-d="1"]'); await h.p.keyboard.press('Control+z'); eq(await h.p.locator('.tr-st b').first().innerText(), '0');
});
test('switching language translates the open chart too', async h => {
  await h.seed({ chart: T.chart(['C'], { capo: 2 }) }); await h.tab('chart'); await h.bar(0); await h.p.click('#langBtn');
  assert.match(await h.p.innerText('#chartKb'), /Next/); assert.match(await h.p.locator('#chartView svg').textContent(), /Capo 2/); eq(await h.p.evaluate(() => /[֐-׿]/.test(document.querySelector('#chartKb').innerText)), false);
});
test('long texts stay inside the chart and do not cover each other', async h => {
  const long = 'שיר עם שם ארוך מאוד שלא נגמר אף פעם '.repeat(5);
  for (const style of ['classic', 'jazz', 'modern', 'stage']) {
    const ch = T.chart(['C', 'G', 'Am', 'F'], { title: long, artist: long, info: long, style }); ch.sections[0].name = long; ch.sections[0].bars[3].tx = [{ p: 4, s: long.slice(0, 60) }];
    await h.seed({ title: long, chart: ch }); await h.tab('chart');
    const r = await h.p.evaluate(() => { const v = document.querySelector('#chartView svg').getBoundingClientRect(), bx = [...document.querySelectorAll('#chartView text')].map(t => t.getBoundingClientRect()); return { out: bx.filter(b => b.left < v.left - 1 || b.right > v.right + 1).length, gap: bx[1].left - bx[0].right, page: document.documentElement.scrollWidth - innerWidth }; });
    eq([r.out, r.gap >= 0, r.page <= 0], [0, true, true], style);
  }
  await h.seed({ chart: T.chart(['C'], { title: 'שיר קצר', artist: 'אמן' }) }); await h.tab('chart'); eq(await h.p.locator('#chartView text').first().getAttribute('font-size'), '30.0');
});

/* ---- export, student, print, offline ---- */
test('every export is a real file, and opening it brings the whole song back', async h => {
  const song = h.song();
  for (const [id, sig] of [['Pdf', '%PDF'], ['Png', '\x89PNG'], ['Jpg', '\xff\xd8\xff'], ['Student', '\xff\xd8\xff']]) for (const expChart of [false, true]) {
    await h.seed({ ...song, expChart }); await h.tab('sheet'); await h.p.click('#exportBtn'); const [d] = await Promise.all([h.p.waitForEvent('download'), h.p.click(`#export${id}Btn`)]);
    const f = path.join(h.tmp, id + expChart); await d.saveAs(f); const buf = fs.readFileSync(f); eq(buf.toString('latin1', 0, sig.length), sig); assert(d.suggestedFilename().startsWith('שיר בדיקה.'), d.suggestedFilename());
    await h.seed({}); await h.tab('sheet'); await h.p.setInputFiles('#impFileIn', f); await h.p.waitForFunction(() => document.querySelectorAll('.chord-card').length === 3); h.same(await h.ls(), song);
  }
});
test('student mode: shows the song, edits nothing, a second song starts clean', async h => {
  const song = h.song(); await h.seed({ title: 'של המורה' });
  const op = await h.ctx.newPage(); await op.goto(h.url + 'manifest.json');
  const [pop] = await Promise.all([op.waitForEvent('popup'), op.evaluate(u => { addEventListener('message', e => { if (e.data && e.data.type === 'sp-ready') window.rdy = 1; }); window.w = window.open(u); }, h.url + '?student=1&lang=he#from-student')]);
  pop.on('pageerror', e => h.errs.push('student: ' + e.message)); await op.waitForFunction(() => window.rdy);
  await op.evaluate(j => window.w.postMessage({ type: 'sp-chords', bytes: new TextEncoder().encode(j), view: 'chart' }, '*'), JSON.stringify({ chords: song.chords, title: song.title, cols: 3, chart: song.chart })); await pop.waitForSelector('#chartView svg');
  await pop.waitForFunction(() => document.querySelectorAll('#chartView .chit[data-k=bar]').length === 4); const before = await pop.locator('#chartView').textContent();
  for (const q of ['.chit[data-k=head]', '.chit[data-k=sec]', '.chit[data-k=bar][data-b="3"]']) { const r = await pop.locator(q).boundingBox(); await pop.mouse.click(r.x + r.width / 2, r.y + r.height / 2); eq(await pop.isVisible('#chSheet'), false, q); }
  for (const k of ['ArrowRight', 'ArrowRight', 'C', 'Backspace']) await pop.keyboard.press(k);
  eq(await pop.locator('#chartView').textContent(), before);
  await op.evaluate(() => window.w.postMessage({ type: 'sp-chords', chords: ['C', 'Gb', 'Ebm'], view: 'sheet', title: 'שני' }, '*')); await pop.waitForFunction(() => document.querySelector('#printTitle').textContent === 'שני');
  eq([await pop.locator('#capoLine').textContent(), await pop.locator('.chord-card').count()], ['', 3]); await pop.reload(); await pop.waitForFunction(() => document.querySelectorAll('.chord-card').length === 3);
  await pop.close(); await op.close(); await h.p.reload(); eq(await h.p.inputValue('#titleInput'), 'של המורה');
});
test('print: the capo is under the title', async h => {
  await h.seed({ title: 'שיר', subtitle: 'אמן', chords: [CMAJ], chart: T.chart([''], { capo: 2 }) }); await h.tab('sheet'); await h.p.emulateMedia({ media: 'print' });
  const y = q => h.p.evaluate(s => document.querySelector(s).getBoundingClientRect().top, q); assert(await y('#printTitle') < await y('#printSub') && await y('#printSub') < await y('#capoLine')); await h.p.emulateMedia({ media: 'screen' });
});
test('offline: only the app page is kept, not another page or an error page', async h => {
  await h.p.goto(h.url + 'index.html'); await h.p.evaluate(() => navigator.serviceWorker.ready); await h.p.waitForFunction(() => navigator.serviceWorker.controller);
  await h.p.goto(h.url + 'index.html'); await h.p.goto(h.url + 'nope.html'); await h.p.goto(h.url + 'manifest.json'); await h.p.waitForTimeout(200);
  await h.ctx.setOffline(true); await h.p.goto(h.url + 'index.html?student=1'); eq(await h.p.locator('#grid').count(), 1); await h.ctx.setOffline(false);
});

(async () => {
  const srv = await T.serve(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gcs-')), only = process.env.ONLY || ''; let fail = 0, n = 0;
  const b = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });          // Hebrew file names need a UTF-8 locale
  for (const [W, H, phone] of [[390, 844, true], [1280, 900, false]]) for (const [name, fn, noisy] of tests.filter(x => x[0].includes(only))) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: phone, hasTouch: phone, acceptDownloads: true, serviceWorkers: name.startsWith('offline') ? 'allow' : 'block' });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); ctx.setDefaultTimeout(8000);
    const p = await ctx.newPage(), h = { p, ctx, url: srv.url, tmp, errs: [] }; p.on('pageerror', e => h.errs.push(e.message));
    h.seed = async (st, lib) => { await p.goto(srv.url + 'manifest.json'); await p.evaluate(([k, v, k2, v2]) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem(k, v); if (v2) localStorage.setItem(k2, v2); }, [T.LS, JSON.stringify(T.state(st)), T.LIB, lib && JSON.stringify(lib)]); await p.goto(srv.url); };
    h.ls = async () => { await p.waitForTimeout(320); return p.evaluate(k => JSON.parse(localStorage.getItem(k)), T.LS); };
    h.lib = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '[]'), T.LIB);
    h.tab = t => p.click(phone ? `[data-tab=${t}]` : `[data-mode=${t === 'chart' ? 'chart' : 'editor'}]`);
    h.bar = (i, o = {}) => p.evaluate(([j, x]) => document.querySelector(`#chartView .chit[data-k=bar][data-b="${j}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true, ...x })), [i, o]);
    h.names = st => st.chart.sections.flatMap(s => s.bars.flatMap(x => x.c.map(c => c.n))).filter(Boolean);
    h.song = () => { const ch = T.chart(['Ebm', ['Gb', 'Bb7'], 'Abm', 'Ebm'], { title: 'שיר בדיקה', artist: 'אמן', capo: 2 }), x = ch.sections[0].bars; x[0].rs = true; x[0].tx = [{ p: 0, s: 'עצירה' }]; x[2].v = 1; x[2].re = true; x[3].v = 2; x[3].fin = true; return { title: 'שיר בדיקה', subtitle: 'אמן', chords: [C('Ebm', [-1, 1, 3, 3, 2, 1], 6), C('Gb', [2, 4, 4, 3, 2, 2]), C('Bb7', [-1, 1, 3, 1, 3, 1])], chart: ch }; };
    h.same = (st, song) => { const cut = s => [s.title, s.subtitle, s.chords.map(c => [c.name, c.base, c.frets]), s.chart.capo, s.chart.sections]; eq(cut(JSON.parse(JSON.stringify(st))), cut(JSON.parse(JSON.stringify(song)))); };
    n++;
    try { await fn(h); if (h.errs.length) throw new Error('page errors: ' + h.errs.join(' | ')); console.log(`ok   ${W} ${name}`); }
    catch (e) { fail++; console.log(`FAIL ${W} ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); }
    await ctx.close();
  }
  await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(`\n${n - fail}/${n} passed`); process.exit(fail ? 1 : 0);
})();
