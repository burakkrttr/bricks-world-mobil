// Builds a set through the real page with real touch only: node build.js SET [LAST STEP] [WxH] (default: the whole set, 844x390).
// The page is only read (camera, brick in hand) to know where a player would put the finger; every action is a touch on the screen.
// Per piece: "drag" (one drag was enough), "arrows n", "view" (the camera had to be moved first), or FAILED.
const X = require('./lib.js'), { C, L } = X, fs = require('fs');
const ID = process.argv[2] || 'boat', B = L.byId(ID), S = L.steps(B), LAST = Math.min(+(process.argv[3] || S.length), S.length), [W, H] = (process.argv[4] || '844x390').split('x').map(Number);
const same = (a, b) => a && C.samePiece(a, b) && a.c === b.c, KEYS = { '1,0': 'nR', '-1,0': 'nL', '0,1': 'nU', '0,-1': 'nD' };
(async () => {
  const t0 = Date.now(), P = await X.open({ seed: Object.assign({ 'brickcastle.v1': '{"v":2,"mine":"do not touch"}' }, X.save(() => {})), ctx: { viewport: { width: W, height: H } } }), { p, T, idle, tap, drag, line } = P, log = [], hand = () => T(() => BF.mobil._t.hand()), info = () => T(() => ({ c: BF.mobil._t.cam(), v: BF.mobil._t.view(), n: BF.mobil._t.sub().pieces.length }));
  await tap('.set[data-id=' + ID + ']'); await idle();
  // where to touch down first: a free spot of the 3D view
  async function tryDrag(E, only) {
    const { c, v } = await info(), sim = new L.World(B, await T(() => BF.mobil._t.sub().pieces)), h = L.hold(C.partKey(E), E.r, E.u);
    // the studs (or wall face) a player would aim at, nearest the middle of the piece first
    const mx = E.x + E.sx / 2, mz = E.z + E.sz / 2; let cand = C.pieceCells(E).filter(q => q.y === E.y && (E.y === 0 || sim.at(q.x, E.y - 1, q.z) >= 0)).map(q => [q.x + 0.5, E.y * C.LY, q.z + 0.5]).sort((a, b) => Math.hypot(a[0] - mx, a[2] - mz) - Math.hypot(b[0] - mx, b[2] - mz));
    if (E.k === 'torch') { const k = [[-1, 0], [0, -1], [1, 0], [0, 1]][E.r & 3]; cand = [0.5, 1.5, 2.5].map(d => [E.x + 0.5 + k[0] * 0.5, (E.y + d) * C.LY, E.z + 0.5 + k[1] * 0.5]); }
    let best = null; const lift = await T(() => BF.mobil._t.lift());
    for (const q of cand) {
      const a = L.project(c, v, q), t = sim.target(L.rayAt(c, v, a.x, a.y)), g = t && sim.settle(h, t); if (!g || a.y < 4 || a.y + lift > v.H - 3 || a.x < 3 || a.x > v.W - 3) continue;
      const d = g.y === E.y ? Math.abs(g.x - E.x) + Math.abs(g.z - E.z) : 99; if (!best || d < best.d) best = { a, d }; if (!d) break;
    }
    if (!best || best.d > (only ? 0 : 6)) return null;
    const from = [Math.min(Math.max(best.a.x, v.free.l + 30), v.free.r - 30) + 40, Math.min(best.a.y + lift + 30, v.free.b - 10)];
    // the brick's height above the finger can change a little when the brick is first moved: look, then correct, as a player does
    // as a player does since the view-turn change: tap near the place (the brick goes there), then take hold of the brick itself and drag it;
    // the finger's grip (where the brick sits relative to the finger) is read after the first movement, then the finger goes where it must
    await P.send('touchStart', [from]); await P.send('touchEnd', []); await idle();
    const hb = await T(() => BF.mobil._t.handBox()); if (!hb) return null;
    const f0 = [hb.fx, Math.min(hb.fy + 6, v.free.b - 4)];
    await P.send('touchStart', [f0]); await P.send('touchMove', [[f0[0] + 5, f0[1] + 9]]); await X.sleep(30);
    const gr = await T(() => BF.mobil._t.grip()); if (!gr) { await P.send('touchEnd', []); return null; }
    for (const q of line([f0[0] + 5, f0[1] + 9], [best.a.x - gr.ox, best.a.y - gr.oy], 5)) { await P.send('touchMove', [q]); await X.sleep(12); }
    await X.sleep(150); await P.send('touchEnd', []); await idle();
    let g = (await hand()).g; if (same(g, E)) return { how: 'drag', arrows: 0 };
    if (only) return null;
    let n = 0; for (; n < 8 && g && (g.x !== E.x || g.z !== E.z); n++) {
      const dx = Math.sign(E.x - g.x), dz = dx ? 0 : Math.sign(E.z - g.z), key = Object.keys(KEYS).find(k => { const [a, b] = k.split(',').map(Number), d = L.slideDir(c.yaw, a, b); return d[0] === dx && d[1] === dz; });
      await tap('#' + KEYS[key]); g = (await hand()).g;
    }
    return same(g, E) ? { how: 'arrows', arrows: n } : null;
  }
  for (let n = 0; n < LAST; n++) {
    if (n) { await tap('#cNext'); await idle(); }
    const st = await T(() => BF.mobil._t.sub().step); if (st !== n) throw new Error('step ' + st + ' instead of ' + n);
    for (const ix of S[n].pieces) {
      const E = B.pieces[ix], key = C.partKey(E), before = (await info()).n;
      let h = await hand(); if (!h || h.h.key !== key) { await tap(`.tile[data-key="${key}"]`); h = await hand(); }
      let turns = 0; while (h.h.r !== (E.r % L.rotN(E.k)) && turns < 4) { await tap('#turnBtn'); turns++; h = await hand(); }
      if (h.h.u !== (E.u | 0)) { await tap('#flipBtn'); turns++; }
      let r = await tryDrag(E, true), cam = '';
      if (!r) r = await tryDrag(E, false);
      if (!r || r.arrows > 3) for (const mv of ['reset', 'side', 'side', 'side']) {   // put the brick away, turn the view, take it again
        await tap('.tile[aria-pressed=true]'); if (mv === 'reset') await tap('#viewBtn'); else { const v = (await info()).v, y = v.free.b - 30; await drag(line([v.free.l + 60, y], [v.free.l + 245, y], 6), { pause: 10 }); }
        await idle(); await tap(`.tile[data-key="${key}"]`); await idle(); cam += mv + ' '; r = await tryDrag(E, true) || await tryDrag(E, false); if (r && r.arrows <= 3) break;
      }
      if (r) { await tap('#placeBtn'); await idle(); }
      const ps = await T(() => BF.mobil._t.sub().pieces), placed = ps.length === before + 1 && same(ps[ps.length - 1], E);
      log.push({ step: n + 1, ix, k: E.k, how: !placed ? 'FAILED' : cam ? 'view' : r.how, arrows: r ? r.arrows : null, turns, cam }); if (!placed || cam || (r && r.arrows)) console.log(JSON.stringify(log[log.length - 1]));
      if (!placed) { await P.shot('fail_' + ID + '_' + ix + '.png'); await tap('.tile[aria-pressed=true]').catch(() => {}); }
    }
    if (ID === 'boat' && n === 7) await P.shot('d_boat8.png');
  }
  const cnt = k => log.filter(r => r.how === k).length, sum = { set: ID, view: W + 'x' + H, pieces: log.length, dragOnly: cnt('drag'), arrows: cnt('arrows'), arrowTaps: log.filter(r => r.arrows).map(r => r.arrows), cameraMoved: cnt('view'), failed: cnt('FAILED'), turnedOrFlipped: log.filter(r => r.turns).length };
  await X.sleep(1000); await idle(); const fin = await T(() => document.getElementById('dlgBox').dataset.kind || ''), ps = await T(() => BF.mobil._t.sub().pieces), c = L.compare(B, ps), df = C.differences(B, ps);
  console.log(JSON.stringify(sum)); console.log('finish card:', fin || 'no', '| placed', ps.length, '| differences', JSON.stringify(df.missing.length + '/' + df.extra.length), '| exactly the booklet:', c.same);
  if (LAST === S.length) await P.shot('fin_' + ID + '.png');
  await X.sleep(500); console.log('desktop key untouched:', await T(() => localStorage.getItem('brickcastle.v1') === '{"v":2,"mine":"do not touch"}'), '| page errors', JSON.stringify(P.errs.concat(await T(() => BF.mobil._t.stats.errors))), '|', Math.round((Date.now() - t0) / 1000) + ' s');
  fs.writeFileSync(X.OUT + 'log_' + ID + (W === 844 ? '' : '_' + W) + '.json', JSON.stringify({ sum, log, finish: fin, same: c.same }));
  await P.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
