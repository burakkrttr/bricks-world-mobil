// Frame cost at low graphics with the gatehouse finished (software drawing on 2 CPU cores: a phone's own GPU is not measured here), the time to the
// first pictures, and that nothing is drawn while nothing changes. Also the pictures m_build.png, m_tr.png, m_small.png, m_finish.png (Nunito when reachable).
const X = require('./lib.js'), { L, C } = X, med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
(async () => {
  const errs = [], g = L.byId('gatehouse');
  { const P = await X.open({ seed: X.save(s => { s.sets.gatehouse.pieces = g.pieces.slice(0, 172).map(p => Object.assign({}, p)); s.sets.gatehouse.step = 43; s.sets.castle.pieces = X.upto(L.byId('castle'), 169); s.sets.castle.step = 169; }) }), { T, tap, idle, p } = P;
    const nav = await T(() => performance.getEntriesByType('paint').map(e => e.name + ' ' + Math.round(e.startTime)).join(', ')); console.log('page:', nav); await idle(); await X.sleep(300); await P.shot('m_home.png'); console.log('nine set pictures done', Math.round(await T(() => performance.now())), 'ms after opening the page (upper bound)');
    await idle();
    for (const id of ['gatehouse', 'castle']) {
      const t0 = Date.now(); await tap('.set[data-id=' + id + ']'); await p.waitForFunction(() => BF.mobil._t.stats.frames > 0 && BF.mobil._t.set() && !document.getElementById('build').hidden); await idle(); const open = Date.now() - t0;
      await tap('.tile:not(.zero)'); await idle(); const v = await T(() => BF.mobil._t.view()), cx = (v.free.l + v.free.r) / 2, cy = (v.free.t + v.free.b) / 2, dr = [], ob = [];
      // a frame drawn to the end: the browser is asked to read a pixel back, so software drawing is counted
      await T(() => { const gl = document.getElementById('gl').getContext('webgl2') || document.getElementById('gl').getContext('webgl'), R = THREE.WebGLRenderer; window.__ft = []; const f = window.requestAnimationFrame; window.requestAnimationFrame = fn => f(t => { const a = performance.now(), n = BF.mobil._t.stats.frames; fn(t); if (BF.mobil._t.stats.frames > n) { const js = performance.now() - a, px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); window.__ft.push([js, performance.now() - a]); } }); });
      await P.drag(P.line([cx - 60, cy + 90], [cx + 80, cy + 60], 25), { pause: 60 }); await idle(); const a = await T(() => window.__ft.splice(0));
      await tap('.tile[aria-pressed=true]'); await idle(); await T(() => window.__ft.splice(0)); await P.drag(P.line([cx - 60, cy], [cx + 80, cy + 20], 25), { pause: 60 }); await idle(); const b = await T(() => window.__ft.splice(0));
      const info = await T(() => BF.mobil._t.info()), n0 = await T(() => BF.mobil._t.stats.frames); await X.sleep(1500); const n1 = await T(() => BF.mobil._t.stats.frames);
      console.log(id, '| tap to the finished first screen', open, 'ms | dragging a brick: script', med(a.map(q => q[0])).toFixed(1), 'ms, with drawing', med(a.map(q => q[1])).toFixed(0), 'ms (' + a.length + ' frames) | turning: script', med(b.map(q => q[0])).toFixed(1), 'ms, with drawing', med(b.map(q => q[1])).toFixed(0), 'ms |', info.calls, 'draw calls,', info.tris, 'triangles,', info.w + 'x' + info.h, '| frames in 1.5 s at rest:', n1 - n0);
      await tap('#back'); await X.sleep(200);
    }
    errs.push(...P.errs, ...(await T(() => BF.mobil._t.stats.errors))); await P.close(); }
  for (const [name, lang, W, H] of [['m_build', 'en', 844, 390], ['m_tr', 'tr', 844, 390], ['m_small', 'tr', 640, 360]]) {
    const car = L.byId('car'), P = await X.open({ fonts: true, seed: X.save(s => { s.lang = lang; s.sets.car.pieces = X.upto(car, 6); s.sets.car.step = 6; }), ctx: { viewport: { width: W, height: H } } }), { T, tap, idle } = P; await T(() => document.fonts.ready); await idle();
    await tap('.set[data-id=car]'); await idle(); await tap('.tile'); await idle(); const v = await T(() => BF.mobil._t.view()), q = (await T(() => BF.mobil._t.project([9, 2, 8]))); const l = await T(() => BF.mobil._t.lift()); await P.drag(P.line([v.free.l + 60, v.free.b - 8], [q.x + 30, q.y + l], 8), { pause: 15 }); await idle(); await X.sleep(300); await P.shot(name + '.png');
    if (name === 'm_build') console.log('Nunito loaded:', await T(() => document.fonts.check('800 15px Nunito') && [...document.fonts].some(f => /Nunito/.test(f.family) && f.status === 'loaded'))); await P.close(); }
  console.log('errors', JSON.stringify(errs));
})().catch(e => { console.error('FATAL', e); process.exit(1); });
