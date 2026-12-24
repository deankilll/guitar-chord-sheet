/* Shared helpers for the browser tests: a tiny static server, a seeded page, key spelling by the circle of fifths. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const APP = process.env.APP || 'index.html';            // APP=versions/guitar-chord-sheet-v1.0.57.html runs the tests on an old version
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/' + APP;
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404, { 'content-type': 'text/html' }); r.end('<h1>404</h1>'); return; }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
    }).listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
  });
}
const LS = 'guitar-chord-sheet-v1', LIB = 'guitar-chord-sheet-library-v1';
const bars = list => list.map(x => ({ c: (Array.isArray(x) ? x : [x]).filter(Boolean).map((n, i) => ({ n, p: i * 4 })) }));
const chart = (list, more = {}) => ({ title: '', artist: '', info: '', style: 'classic', pro: false, sheet: [], sections: [{ name: 'A', bars: bars(list) }], ...more });
const state = (more = {}) => ({ lang: 'he', dark: false, root: false, fingers: false, acc: 'b', title: '', subtitle: '', cols: 3, chords: [], editor: { name: 'C', base: 1, frets: [-1, 3, 2, 0, 1, 0] }, ...more });
/* key spelling, independent of the app's own tables */
const NAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, LET = 'CDEFGAB';
const MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], MIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];   // index = pitch class of the tonic
const pcOf = n => (NAT[n[0]] + (n.match(/#/g) || []).length - (n.slice(1).match(/b/g) || []).length + 12) % 12;
const letterName = (l, pc) => { let d = ((pc - NAT[l]) % 12 + 12) % 12; if (d > 6) d -= 12; return l + (d > 0 ? '#'.repeat(d) : 'b'.repeat(-d)); };
function scale(tonic, minor) {
  let p = pcOf(tonic), i = LET.indexOf(tonic[0]);
  return (minor ? [2, 1, 2, 2, 1, 2, 2] : [2, 2, 1, 2, 2, 2, 1]).map((st, k) => { const n = letterName(LET[(i + k) % 7], p); p = (p + st) % 12; return n; });
}
const lead = tonic => letterName(LET[(LET.indexOf(tonic[0]) + 6) % 7], (pcOf(tonic) + 11) % 12);       // raised 7th
const simple = n => (/##|bb/.test(n) ? Object.keys(NAT).find(l => NAT[l] === pcOf(n)) : n);              // no double accidentals: Fx → G
/* the chords of a key, spelled right: diatonic ones, harmonic V and vii°, and inversions */
function keyChords(tonic, minor) {
  const s = scale(tonic, minor);
  if (!minor) return [s[0], s[5] + 'm', s[3], s[4] + '7', s[1] + 'm', s[2] + 'm', s[6] + 'dim', s[0] + '/' + s[2], s[4] + '/' + s[6], s[3] + '/' + s[5], s[0]];
  const L = simple(lead(tonic));
  return [s[0] + 'm', s[3] + 'm', s[4] + 'm', s[5], s[6], s[2], s[1] + 'dim', s[4] + '7', L + 'dim', s[4] + '/' + L, s[0] + 'm/' + s[2], s[3] + 'm/' + s[5], s[0] + 'm'];
}
module.exports = { ROOT, APP, serve, LS, LIB, bars, chart, state, MAJ, MIN, scale, keyChords, pcOf };
