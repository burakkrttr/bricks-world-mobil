// Node tests of the phone version's own logic: node test/run.js (from anywhere)
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const C = require(ROOT + '/shared/core.js'), L = require(ROOT + '/mobil-logic.js'), I = require(ROOT + '/shared/i18n.js'), M = require(ROOT + '/mobil-i18n.js');
let n = 0; const bad = [];
const ok = (c, m) => { n++; if (!c) { bad.push(m); console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' <> ' + JSON.stringify(b));
const sec = t => console.log(t);
const store = o => { const w = []; return { d: o, w, getItem: k => k in o ? o[k] : null, setItem: (k, v) => { w.push(k); o[k] = String(v); } }; };
const V = { W: 844, H: 390, free: { l: 216, t: 56, r: 692, b: 312 } };
const same = (a, b) => a && C.samePiece(a, b) && a.c === b.c;

sec('the save and its key');
{
  const desk = JSON.stringify({ v: 2, current: 'castle', junk: 1 }), s = store({ 'brickcastle.v1': desk });
  const st = L.load(s); eq(st.gfx, 'low', 'a new player starts on low graphics'); eq(st.sets.castle.pieces, [], 'the desktop save is not read');
  C.setState(st, 'car').pieces.push(Object.assign({}, L.byId('car').pieces[0])); st.sets.car.hand = { key: 'plate:8x1x8:2', r: 1, u: 0, at: [1, 0, 2] }; st.sets.car.step = 3; st.lang = 'tr';
  L.save(s, st); eq(s.w, ['bricksworld.mobil.v1'], 'only the phone key is written'); eq(s.d['brickcastle.v1'], desk, 'the desktop save is untouched');
  const b = L.load(s); eq(b.sets.car.pieces, st.sets.car.pieces, 'bricks come back'); eq(b.sets.car.hand, st.sets.car.hand, 'the brick in hand comes back'); eq([b.sets.car.step, b.lang], [3, 'tr'], 'step and language come back');
  eq(L.load(store({ 'bricksworld.mobil.v1': '{broken' })).gfx, 'low', 'a broken save starts anew');
  ok(!L.save({ setItem: () => { throw new Error('full'); } }, st), 'a full storage does not throw');
  // a set added later: an old save without it gets it empty, and a save that knows a set this version lacks keeps it
  const old = JSON.parse(JSON.stringify(st)); delete old.sets.boat; old.sets.newset = { step: 2, pieces: [], page: 0, cam: null, done: false };
  const o2 = L.load(store({ 'bricksworld.mobil.v1': JSON.stringify(old) })); eq(o2.sets.boat, { step: 0, page: 0, pieces: [], cam: null, done: false }, 'a set the save does not know appears empty'); eq(o2.sets.car.pieces.length, 1, '... without touching the others'); eq(o2.sets.newset.step, 2, 'an unknown set is kept');
  const src = ['mobil.js', 'mobil-logic.js', 'mobil-i18n.js', 'index.html'].map(f => fs.readFileSync(ROOT + '/' + f, 'utf8')).join('\n');
  ok(!/brickcastle/.test(src), 'our files never name the desktop key'); ok(!/lego/i.test(src + fs.readFileSync(ROOT + '/mobil.css', 'utf8') + fs.readFileSync(ROOT + '/manifest.webmanifest', 'utf8') + fs.readFileSync(ROOT + '/README.md', 'utf8')), 'the brand word is nowhere');
}
sec('sets, steps, the strip of parts');
{
  eq(L.order().map(b => b.id), ['car', 'boat', 'gatehouse', 'windmill', 'kizkulesi', 'galata', 'bigben', 'pisa', 'belem', 'castle'], 'ten sets, smallest first');
  eq(L.order().map(L.sizeNote), ['', '', '', 'big', 'big', 'big', 'big', 'big', 'big', 'huge'], 'size notes');
  C.BUILDINGS.forEach(b => {
    const S = L.steps(b); eq(S.reduce((a, s) => a + s.pieces.length, 0), b.pieces.length, b.id + ' steps hold every piece');
    [0, S.length >> 1, S.length - 1].forEach(k => {
      const ps = S.slice(0, k).flatMap(s => s.pieces.map(i => b.pieces[i])), t = L.tray(b, k, ps), need = L.stepParts(b, k);
      eq(t.slice(0, need.length).map(e => e.key), need.map(q => q.key), b.id + ' step ' + (k + 1) + ': its parts come first'); eq(t.length, C.inventory(b).length, 'every part once');
      eq(t.filter(e => !e.now).map(e => e.key), C.inventory(b).map(e => e.key).filter(x => !need.some(q => q.key === x)), 'the rest in box order');
      eq(t.reduce((a, e) => a + e.left, 0), b.pieces.length - ps.length, 'the counts add up'); ok(need.every(q => t.find(e => e.key === q.key).left >= q.n), 'enough bricks for the step');
    });
  });
}
sec('place, take off, undo, reset, counts');
{
  const b = L.byId('car'), sub = { step: 4, pieces: [] }, s = new L.Session(b, sub), p0 = b.pieces[0], p1 = b.pieces[1], key = C.partKey(p0);
  eq(s.left(key), 2, 'two to start'); eq(s.place(p0), '', 'placed'); eq(s.left(key), 1, 'one left'); eq(s.place(p0), 'room', 'no room twice'); eq(s.place(p1), '', 'second'); eq(s.left(key), 0, 'none left');
  eq(s.place(Object.assign({}, p0, { y: 20 })), 'none', 'a part at 0 cannot be placed'); eq(sub.pieces.length, 2, 'nothing added');
  eq(s.place(Object.assign({}, b.pieces[2], { x: 3, z: 3, y: 0 })), '', 'a brick in the wrong place is accepted');
  const all = JSON.stringify(sub.pieces); s.takeOff(0); eq(s.left(key), 1, 'back in the box'); s.undo(); eq(JSON.stringify(sub.pieces), all, 'undo of a take off restores the same order');
  s.reset(); eq([sub.pieces.length, sub.step], [0, 0], 'reset'); s.undo(); eq([JSON.stringify(sub.pieces), sub.step], [all, 4], 'undo of a reset'); s.undo(); s.undo(); s.undo(); eq(sub.pieces, [], 'back to nothing'); eq(s.undo(), null, 'nothing more to undo');
}
sec('compare');
{
  const b = L.byId('boat'), full = () => b.pieces.map(p => Object.assign({}, p));
  let c = L.compare(b, full()); ok(c.same && !c.list.length && c.right === 54, 'a perfect boat'); eq(L.boxLeft(b, full()), 0, 'its box is empty');
  c = L.compare(b, full().slice(0, 20)); eq([c.list.length, c.inBox, c.same], [0, 34, false], 'a correct half: nothing differs, not finished');
  const ps = full(), last = ps.pop(); ps.push(Object.assign({}, last, { x: 0, z: 0, y: 0 })); c = L.compare(b, ps); eq([c.list.length, c.list[0].placed, c.list[0].step, c.same], [1, 53, L.steps(b).length - 1, false], 'one brick elsewhere: named with its step');
  // two bricks of one size in each other's colour: BF.core.differences alone does not see it
  const G = L.byId('gatehouse'), g2 = G.pieces.map(p => Object.assign({}, p)); let i = -1, j = -1;
  for (i = 0; i < g2.length && j < 0; i++) for (let k = i + 1; k < g2.length; k++) if (g2[i].k === g2[k].k && g2[i].sx === g2[k].sx && g2[i].sz === g2[k].sz && g2[i].sy === g2[k].sy && g2[i].c !== g2[k].c) { j = k; break; }
  i--; const t = g2[i].c; g2[i].c = g2[j].c; g2[j].c = t; c = L.compare(G, g2); eq(C.differences(G, g2).extra.length, 0, '(differences is silent about colours)'); eq([c.same, c.list.length, c.list.every(d => d.colour)], [false, 2, true], 'swapped colours are listed');
}
sec('where a brick rests');
{
  const b = L.byId('gatehouse'), P = (k, x, y, z, sx, sy, sz, c) => ({ k, x, y, z, sx, sy, sz, r: 0, u: 0, c: c || 1 });
  const hold = f => L.hold(C.BUILDINGS.flatMap(q => C.inventory(q)).find(f).key, 0, 0), h = hold(e => e.k === 'brick' && e.sx * e.sz === 4 && e.sx !== e.sz);
  let w = new L.World(b, []); const down = (x, z) => ({ o: [x, 30, z], d: [0, -1, 0.0001] });
  let g = w.settle(h, w.target(down(10.5, 10.5))); eq([g.y, C.pieceCells(g).some(c => c.x === 10 && c.z === 10)], [0, true], 'on the plate it covers the stud aimed at');
  // two posts with a gap: the brick aimed at one post settles on both
  const s = L.pieceOf(h, 0, 0, 0), long = Math.max(s.sx, s.sz), ax = s.sx > 1; const post = d => ax ? P('brick', 20 + d, 0, 20, 1, 3, 1) : P('brick', 20, 0, 20 + d, 1, 3, 1);
  w = new L.World(b, [post(0), post(long - 1)]); g = w.settle(h, w.target(down(20.5, 20.5))); eq([g.x, g.y, g.z], [20, 3, 20], 'it settles on the most studs');
  // arrows: exactly one stud, down off an edge, up onto a brick, stop at the plate's edge
  w = new L.World(b, [P('brick', 20, 0, 20, 4, 3, 2)]); const one = hold(e => e.k === 'brick' && e.sx === 1 && e.sz === 1); g = L.pieceOf(one, 20, 3, 20);
  g = w.nudge(g, -1, 0); eq([g.x, g.y, g.z], [19, 0, 20], 'off the edge it comes down'); g = w.nudge(g, 1, 0); eq([g.x, g.y, g.z], [20, 3, 20], 'and goes up again'); eq(w.nudge(L.pieceOf(one, 0, 0, 5), -1, 0), null, 'not over the edge of the plate');
  eq(w.nudge(L.pieceOf(one, 19, 6, 20), 0, 1), L.pieceOf(one, 19, 6, 21), 'a brick held at a wall keeps its height');
  // turning four times brings it back
  g = L.pieceOf(h, 10, 0, 10); let h2 = h, q = g; for (let r = 1; r <= 4; r++) { h2 = L.hold(h.key, r, 0); q = w.turned(q, h2); } eq([q.x, q.z], [10, 10], 'no drift when turned');
  eq(L.slideDir(Math.PI / 2, 1, 0), [1, 0], 'seen from the front, right is +x'); eq(L.slideDir(Math.PI / 2, 0, 1), [0, -1], 'and away is -z');
}
sec('the camera: rays and projection agree; every step is in view');
{
  const p = { yaw: 1.2, pitch: 0.7, dist: 25, tx: 10, ty: 2, tz: 12 }, r = L.rayAt(p, V, 300, 200), q = L.project(p, V, [0, 1, 2].map(i => r.o[i] + 7 * r.d[i])); ok(Math.hypot(q.x - 300, q.y - 200) < 1e-6, 'a point on the ray of a pixel projects to that pixel');
  const m = L.project(p, V, [10, 2, 12]); eq([Math.round(m.x), Math.round(m.y)], [454, 184], 'the target is in the middle of the free part of the screen');
  C.BUILDINGS.forEach(b => {
    const s = new L.Session(b, { step: 0, pieces: [] }); let out = 0, seenSpawn = 0, one = 0;
    L.steps(b).forEach(S => {
      const pose = L.stepPose(b, S.n, s.world, V);
      S.pieces.forEach(i => { const E = b.pieces[i], c = L.project(pose, V, [E.x + E.sx / 2, (E.y + E.sy / 2) * C.LY, E.z + E.sz / 2]); if (c.x < V.free.l || c.x > V.free.r || c.y < V.free.t || c.y > V.free.b) out++; });
      // a brick just taken must not appear where the booklet wants it
      const h = L.hold(C.partKey(b.pieces[S.pieces[0]]), 0, 0), T = s.world.target(L.rayAt(pose, V, 454, 272)), g = T && s.world.settle(h, T); one++; if (S.pieces.some(i => same(g, b.pieces[i]))) seenSpawn++;
      S.pieces.forEach(i => s.sub.pieces.push(b.pieces[i])); s.changed();
    });
    eq(out, 0, b.id + ': pieces outside the free view'); console.log('   ' + b.id + ': of ' + one + ' steps, a brick just taken waits by chance on a right spot in ' + seenSpawn); ok(seenSpawn <= one * 0.1, b.id + ': the waiting place gives no hints');
  });
}
sec('every piece of the boat, the car and the gatehouse can be aimed at');
['boat', 'car', 'gatehouse'].forEach(id => {
  const b = L.byId(id), s = new L.Session(b, { step: 0, pieces: [] }); let direct = 0, slid = 0, no = [];
  b.pieces.forEach((E, i) => {
    const h = L.hold(C.partKey(E), E.r, E.u), w = s.world; let best = 99;
    C.pieceCells(E).filter(c => c.y === E.y).forEach(c => { const T = { n: [0, 1, 0], adj: [c.x, E.y, c.z], idx: -1 }; if (E.y && w.at(c.x, E.y - 1, c.z) < 0) return; const g = w.settle(h, T); if (g.y === E.y) best = Math.min(best, Math.abs(g.x - E.x) + Math.abs(g.z - E.z)); });
    if (best === 0) direct++; else if (best < 4) slid++; else if (E.k !== 'torch') no.push(i);
    eq(s.place(E), '', id + ' ' + i);
  });
  eq(no, [], id + ' unreachable'); console.log('   ' + id + ': ' + direct + ' by aiming, ' + slid + ' with arrows'); ok(L.compare(b, s.sub.pieces).same, id + ' complete');
});
sec('texts');
{
  eq(Object.keys(M.EN), Object.keys(M.TR), 'both languages have the same keys in the same order'); Object.keys(M.EN).forEach(k => ok(M.EN[k] && M.TR[k], 'empty ' + k)); ok(Object.keys(M.EN).every(k => /^m\./.test(k)), 'our keys start with m.');
  Object.keys(M.EN).forEach(k => { const v = s => (s.match(/\{(\w+)/g) || []).sort().join(); eq(v(M.EN[k]), v(M.TR[k]), 'same variables in ' + k); });
  const src = fs.readFileSync(ROOT + '/mobil.js', 'utf8') + fs.readFileSync(ROOT + '/index.html', 'utf8'), used = [...src.matchAll(/(?:\bT\(|\btn\(|data-i18n(?:-aria)?=)['"]([\w.]+)['"]/g)].map(m => m[1]);
  used.forEach(k => ok(I.EN[k] || I.EN[k + '.one'] || M.EN[k] || M.EN[k + '.one'] || k === 'm.', 'text exists: ' + k));
}
console.log(bad.length ? bad.length + ' of ' + n + ' checks FAILED' : n + ' checks\nALL CHECKS PASSED'); process.exit(bad.length ? 1 : 0);
