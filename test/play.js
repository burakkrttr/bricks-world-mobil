// The other rules through the real page with real touch: wrong brick, take off, undo, counts, a part at 0, reload, the booklet, the camera, two
// fingers with a brick in hand, compare, reset, menu, finish card with a wrong brick, languages, portrait. Looks at the state; acts by touch only.
const X = require('./lib.js'), { C, L } = X; let n = 0; const bad = [];
const ok = (c, m) => { n++; console.log((c ? '  ok ' : '  FAIL ') + m); if (!c) bad.push(m); };
const D = '{"v":2,"current":"castle","sets":{},"mine":[1,2,3]}';
const near = (a, b, e) => Math.abs(a - b) <= e;
// with a brick in hand: a short tap in the view sends the brick to the tapped spot (a drag beside the brick turns the view)
const tapAt = async (P, q) => { await P.send('touchStart', [q]); await P.send('touchEnd', []); await P.idle(); };
(async () => {
  const errs = [];
  { // ---- a fresh phone, Turkish
    const P = await X.open({ seed: { 'brickcastle.v1': D } }), { p, T, idle, tap, drag, line, pinch } = P, t = { hand: () => T(() => BF.mobil._t.hand()), cam: () => T(() => BF.mobil._t.cam()), N: () => T(() => BF.mobil._t.sub().pieces.length), step: () => T(() => BF.mobil._t.sub().step), note: () => T(() => document.getElementById('note').hidden ? '' : document.getElementById('note').textContent), cnt: k => T(k => document.querySelector('.tile[data-key="' + k + '"] b').textContent, k) };
    await idle(); ok(await T(() => document.documentElement.lang === 'tr' && document.querySelectorAll('.set').length === 10), 'Turkish by the browser, ten sets');
    ok(await T(() => BF.mobil._t.state().gfx === 'low'), 'graphics low by default');
    await tap('.set[data-id=car]'); await idle(); const V = await T(() => BF.mobil._t.view()), cx = (V.free.l + V.free.r) / 2, cy = (V.free.t + V.free.b) / 2, key = 'plate:8x1x8:2', TILE = `.tile[data-key="${key}"]`;
    let c0 = await t.cam();
    // the page's camera arithmetic is the picture's
    const pr = await T(() => { const q = [3, 1, 12]; return [BF.mobil._t.project(q), BF.mobil._t.three(q)]; }); ok(near(pr[0].x, pr[1].x, 0.01) && near(pr[0].y, pr[1].y, 0.01), 'aim and picture agree to a hundredth of a pixel');
    // camera, empty hand
    await drag(line([cx, cy], [cx + 90, cy + 20])); await idle(); let c1 = await t.cam(); ok(Math.abs(c1.yaw - c0.yaw) > 0.4 && c1.dist === c0.dist && c1.tx === c0.tx, 'one finger turns the view: ' + (c1.yaw - c0.yaw).toFixed(2) + ' rad');
    await pinch([cx - 40, cy], [cx + 40, cy], [cx - 100, cy], [cx + 100, cy]); await idle(); let c2 = await t.cam(); ok(near(c2.dist / c1.dist, 0.4, 0.05), 'pinch zooms: distance x' + (c2.dist / c1.dist).toFixed(2));
    await pinch([cx - 40, cy], [cx + 40, cy], [cx + 20, cy + 30], [cx + 100, cy + 30]); await idle(); let c3 = await t.cam(); ok(Math.hypot(c3.tx - c2.tx, c3.tz - c2.tz) > 0.8 && near(c3.dist, c2.dist, 0.2) && c3.yaw === c2.yaw, 'two fingers together slide the view');
    await tap('#viewBtn'); await idle(); let c4 = await t.cam(); ok(near(Math.cos(c4.yaw - c0.yaw), 1, 1e-6) && near(c4.dist, c0.dist, 1e-6), 'reset view brings the first view back');
    ok(await t.N() === 0, 'nothing was placed by all that');
    await p.touchscreen.tap(cx, cy); ok(/kutudan bir tuğla/.test(await t.note()), 'a tap with an empty hand only says: ' + await t.note());
    // take, drag, lift
    await tap(TILE); await idle(); let h = await t.hand(); ok(h && h.h.r === 0 && await T(k => document.querySelector(k).getAttribute('aria-pressed') === 'true', TILE), 'a tapped tile is in hand, unturned, outlined');
    let above = null; const f = [cx + 20, cy + 60]; await drag(line([cx + 60, cy + 90], f), { pause: 15, hold: async () => { await X.sleep(100); above = await T(() => { const g = BF.mobil._t.hand().g, y = []; for (let i = 0; i < 8; i++) y.push(BF.mobil._t.project([g.x + (i & 1 ? g.sx : 0), (g.y + (i & 2 ? g.sy : 0)) / 3, g.z + (i & 4 ? g.sz : 0)]).y); return [Math.min(...y), Math.max(...y)]; }); await P.shot('d_drag.png'); } });
    ok((above[0] + above[1]) / 2 < f[1] - 50, `the brick is above the finger: brick ${above.map(Math.round)}, finger ${Math.round(f[1])}`);
    await idle(); h = await t.hand(); ok(h.g && await t.N() === 0, 'lifting the finger does not place it'); const g0 = h.g;
    for (const [id, dx, dz] of [['nR', 1, 0], ['nU', 0, 1], ['nL', -1, 0], ['nD', 0, -1]]) { const a = (await t.hand()).g, yaw = (await t.cam()).yaw; await tap('#' + id); const b = (await t.hand()).g, d = L.slideDir(yaw, dx, dz); ok(b.x - a.x === d[0] && b.z - a.z === d[1], id + ' moves it exactly one stud'); }
    ok(JSON.stringify((await t.hand()).g) === JSON.stringify(g0), 'right, away, left, nearer: back where it was');
    // on the screen, the right arrow goes right and the up arrow goes up
    { const c = await t.cam(), v = await T(() => BF.mobil._t.view()), a = L.project(c, v, [9, 0, 9]), r = L.slideDir(c.yaw, 1, 0), u = L.slideDir(c.yaw, 0, 1), R = L.project(c, v, [9 + r[0], 0, 9 + r[1]]), U = L.project(c, v, [9 + u[0], 0, 9 + u[1]]); ok(R.x > a.x + 10 && U.y < a.y - 8, 'arrows point along the screen'); }
    // two fingers with a brick in hand
    c1 = await t.cam(); await pinch([cx - 40, cy], [cx + 40, cy], [cx - 70, cy + 20], [cx + 70, cy + 20]); await idle(); c2 = await t.cam(); ok(c2.dist < c1.dist * 0.7 && JSON.stringify((await t.hand()).g) === JSON.stringify(g0), 'with a brick in hand two fingers zoom and slide, the brick stays'); await tap('#viewBtn'); await idle();
    // rotate only by the button; wrong place accepted
    await tap('#turnBtn'); ok((await t.hand()).h.r === 1, 'Rotate turns it'); await tap('#turnBtn');
    ok(await t.cnt(key) === '2x', 'two in the box'); await tapAt(P, [cx + 110, cy + 20]); await idle(); await tap('#placeBtn'); await idle(); ok(await t.N() === 1 && await t.cnt(key) === '1x', 'Place puts it down, wrong or not; one left: ' + JSON.stringify(await T(() => { const q = BF.mobil._t.sub().pieces[0]; return [q.x, q.y, q.z]; })));
    h = await t.hand(); ok(h && h.h.key === key, 'the same part stays in hand while its count lasts');
    const st0 = await t.step(); await X.sleep(300); await tapAt(P, [cx - 60, cy + 40]); await idle(); await tap('#placeBtn'); await idle(); ok(await t.N() === 2 && await t.cnt(key) === '0x' && !(await t.hand()), 'the second one empties the tile and the hand');
    await tap(TILE); ok(!(await t.hand()) && /yerleştirildi/.test(await t.note()), 'a part at 0 cannot be taken: ' + await t.note());
    ok(await t.step() === st0, 'the booklet did not move by itself');
    ok(await T(() => !document.querySelector('#build .ok, #build .done, #build .tick') && !/[✓✔]/.test(document.getElementById('build').textContent)), 'no completion marks');
    // take off, undo
    await tap('#offBtn'); ok(/dokun/.test(await t.note()), 'take-off mode says so: ' + await t.note()); let q = await T(() => { const g = BF.mobil._t.sub().pieces[0]; return BF.mobil._t.project([g.x + 4, g.sy / 3, g.z + 4]); });
    c1 = await t.cam(); await drag(line([cx, cy], [cx + 40, cy])); await idle(); ok((await t.cam()).yaw !== c1.yaw && await t.N() === 2, 'in take-off mode a drag turns the view'); await P.shot('m_off.png'); q = await T(() => { const g = BF.mobil._t.sub().pieces[0]; return BF.mobil._t.project([g.x + 4, g.sy / 3, g.z + 4]); });
    const all = await T(() => JSON.stringify(BF.mobil._t.sub().pieces)); await p.touchscreen.tap(q.x, q.y); await idle(); ok(await t.N() === 1 && await t.cnt(key) === '1x', 'a tapped brick goes back into the box');
    await tap('#undoBtn'); await idle(); ok(await T(() => JSON.stringify(BF.mobil._t.sub().pieces)) === all && await t.cnt(key) === '0x', 'undo puts it back'); await tap('#undoBtn'); await idle(); ok(await t.N() === 1, 'undo again takes the last placed one off'); await tap('#offBtn');
    // the booklet
    await tap('#cNext'); await idle(); ok(await t.step() === 1, 'next step'); await tap('#cPrev'); await idle(); ok(await t.step() === 0, 'previous step'); await tap('#cNext'); await idle();
    await tap('#cPic'); await X.sleep(500); ok(await T(() => !document.getElementById('book').hidden), 'the picture opens the large booklet'); await P.shot('m_booklet.png');
    const bk = () => T(() => BF.mobil._t.book()); await pinch([430, 200], [500, 200], [360, 200], [570, 200]); await X.sleep(500); let z = await bk(); ok(z.z > 2.4, 'pinch zooms the picture: x' + z.z.toFixed(2)); await drag(line([500, 200], [420, 170])); await X.sleep(400); let z2 = await bk(); ok(z2.x > z.x && z2.z === z.z, 'one finger slides it'); await P.shot('d_bookzoom.png');
    await tap('#bOut'); await tap('#bOut'); await tap('#bOut'); await X.sleep(300); ok((await bk()).z === 1, '− goes back to the whole picture'); await tap('#bIn'); ok(near((await bk()).z, 1.5, 1e-9), '+ zooms'); await tap('#bNext'); await idle(); ok(await t.step() === 2 && (await bk()).step === 2, 'next in the large booklet'); await tap('#bPrev'); await idle(); await tap('#bClose'); ok(await T(() => document.getElementById('book').hidden) && await t.step() === 1, 'close');
    // reload keeps everything
    await tap('.tile.now'); await tapAt(P, [cx + 30, cy + 50]); await idle(); await tap('#nL'); await tap('#turnBtn'); await X.sleep(700); const S0 = await T(() => { const q = JSON.parse(localStorage.getItem('bricksworld.mobil.v1')); return JSON.stringify([BF.mobil._t.sub().pieces, BF.mobil._t.sub().step, BF.mobil._t.hand(), q.sets.car.pieces]); }), camA = await t.cam();
    await p.reload(); await p.waitForFunction(() => window.BF && BF.mobil && BF.mobil._t.ready); await idle(); const S1 = await T(() => { const q = JSON.parse(localStorage.getItem('bricksworld.mobil.v1')); return JSON.stringify([BF.mobil._t.sub().pieces, BF.mobil._t.sub().step, BF.mobil._t.hand(), q.sets.car.pieces]); }), camB = await t.cam(); ok(S0 === S1 && near(camA.dist, camB.dist, 0.01) && near(camA.yaw, camB.yaw, 0.001), 'a reload keeps the bricks, the step, the brick in hand and the view');
    // menu
    await tap('#buildMenu'); await X.sleep(150); await P.shot('m_menu.png'); await tap('[data-lang=en]'); await X.sleep(300); ok(await T(() => document.getElementById('placeBtn').textContent === 'Place' && document.getElementById('setName').textContent === 'Little car' && /smooth tile, .*left/.test(document.querySelector('.tile').getAttribute('aria-label')) || /tile/.test(document.querySelector('.tile').getAttribute('aria-label'))), 'English at once'); ok(!!(await t.hand()), 'the brick is still in hand');
    await tap('[data-sound="0"]'); await tap('[data-gfx=high]'); await X.sleep(400); await idle(); ok(await T(() => BF.mobil._t.state().sound === false && BF.sound.enabled === false && BF.mobil._t.state().gfx === 'high'), 'sound off, graphics high'); await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 330 }] }); await P.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await X.sleep(200); await P.shot('d_high.png'); await tap('#buildMenu'); await tap('[data-gfx=low]'); await idle();
    await tap('#mCompare'); ok(await T(() => BF.mobil._t.marks().length === 0), 'Compare: one brick alone does not differ (a set may stand anywhere on the plate, as on the desktop)'); await tap('#dlgBox .btns button'); await tap('.tile.now'); await drag(line([cx, cy + 90], [cx + 60, cy + 70]), { pause: 15 }); await idle(); await tap('#placeBtn'); await idle(); await tap('#undoBtn'); await idle(); await tap('#placeBtn'); await idle(); await tap('#buildMenu'); await tap('#mCompare'); await X.sleep(300); let dt = await T(() => document.getElementById('dlgBox').innerText); ok(/1 brick differs/.test(dt) && await T(() => BF.mobil._t.marks().length === 1), 'Compare finds the wrong brick and marks it'); await P.shot('m_compare_en.png'); await tap('#dlgBox .btns button'); await X.sleep(200); await P.shot('d_marks.png');
    await tap('#buildMenu'); await tap('#mReset'); ok(await t.N() === 2 && await T(() => document.getElementById('dlgBox').dataset.kind === 'reset'), 'Reset asks first'); await tap('#dlgBox .btns .soft'); ok(await t.N() === 2, 'keep building keeps it'); await tap('#buildMenu'); await tap('#mReset'); await tap('#dlgBox .btns .warn'); await idle(); ok(await t.N() === 0 && await t.step() === 0, 'reset'); await tap('#undoBtn'); await idle(); ok(await t.N() === 2, 'undo brings the bricks back');
    // the view was never seen by the browser: no zoom, no scroll
    ok(await T(() => visualViewport.scale === 1 && scrollX === 0 && scrollY === 0), 'the page itself never zoomed or scrolled');
    // a lost 3D context comes back
    await T(() => { const g = document.getElementById('gl').getContext('webgl2') || document.getElementById('gl').getContext('webgl'); const x = g.getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 200); }); await X.sleep(1200); await idle(); await P.shot('d_restored.png');
    // the strip scrolls under a finger
    { const tr = await p.locator('#tray').boundingBox(); await drag(line([tr.x + 250, tr.y + 30], [tr.x + 40, tr.y + 30], 10), { pause: 16 }); await X.sleep(500); ok(await T(() => document.getElementById('tiles').scrollLeft > 100) && !(await t.hand()), 'the strip scrolls sideways and takes nothing'); }
    await tap('#back'); await X.sleep(300); ok(await T(() => BF.mobil._t.set() === null && /2 \/ 42 bricks/.test(document.querySelector('.set[data-id=car]').innerText)), 'back to the sets, the card shows 2 / 42');
    await p.setViewportSize({ width: 390, height: 844 }); await X.sleep(300); ok(await T(() => getComputedStyle(document.getElementById('turn')).display === 'flex'), 'portrait shows the turn-your-phone note'); await P.shot('m_portrait.png');
    ok(await T(() => localStorage.getItem('brickcastle.v1')) === D, 'the desktop save is byte-identical'); ok(await T(() => Object.keys(localStorage).sort().join()) === 'brickcastle.v1,bricksworld.mobil.v1', 'only our own key was added');
    errs.push(...P.errs, ...(await T(() => BF.mobil._t.stats.errors))); await P.close();
  }
  { // ---- the finish card with a wrong brick: the last piece of the boat put elsewhere by touch
    const b = L.byId('boat'), P = await X.open({ seed: X.save(s => { s.sets.boat.pieces = X.upto(b, 14).slice(0, 53); s.sets.boat.step = 13; }) }), { T, idle, tap, drag, line } = P;
    await tap('.set[data-id=boat]'); await idle(); await tap('#tiles .tile:not(.zero)'); await tapAt(P, [330, 215]); await idle(); await tap('#placeBtn'); await X.sleep(1500); await idle();
    const d = await T(() => [document.getElementById('dlgBox').dataset.kind, document.getElementById('dlgBox').innerText, document.querySelectorAll('.diff').length]); ok(d[0] === 'finish' && d[2] === 1 && /54 tuğladan 53’ü/.test(d[1]), 'the finish card names the one brick that differs: ' + JSON.stringify(d[1])); await P.shot('m_finish_wrong.png');
    await tap('.diff'); await idle(); ok(await T(() => document.getElementById('dlg').hidden && BF.mobil._t.marks().length === 1), 'a tap on it opens its step and marks the brick'); await P.shot('d_after_diff.png');
    errs.push(...P.errs, ...(await T(() => BF.mobil._t.stats.errors))); await P.close();
  }
  ok(!errs.length, 'no console errors ' + JSON.stringify(errs));
  console.log(bad.length ? bad.length + ' of ' + n + ' FAILED: ' + bad.join(' | ') : 'all ' + n + ' play checks passed'); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e, bad); process.exit(1); });
