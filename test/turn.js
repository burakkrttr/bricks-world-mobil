// the owner's report: "with a part chosen I cannot turn the view". With a brick in hand, a finger beside the brick turns the view and the brick
// stays; a finger on the brick moves it and the view stays; a tap beside it sends it there; two fingers still zoom.
const X = require('./lib.js');
(async () => {
  const P = await X.open({ seed: X.save(() => {}), ctx: { viewport: { width: 844, height: 390 } } }), { T, idle, tap, line, send, pinch } = P; let bad = 0;
  const ok = (c, m) => { console.log((c ? '  ok ' : 'FAIL ') + m); if (!c) bad++; };
  const cam = () => T(() => { const c = BF.mobil._t.info ? BF.mobil._t.info().c : null; return c; }), hand = () => T(() => BF.mobil._t.hand());
  await tap('.set[data-id=car]'); await idle(); await tap('#tiles .tile:not(.zero)'); await idle();
  const camOf = () => T(() => JSON.parse(JSON.stringify(BF.mobil._t.cam ? BF.mobil._t.cam() : null)));
  let c0 = await camOf(), h0 = (await hand()).g, hb = await T(() => BF.mobil._t.handBox());
  // a spot well away from the brick
  const far = [hb.fx > 480 ? 300 : 620, 120];
  await send('touchStart', [far]); for (const q of line(far, [far[0] + 110, far[1] + 30], 8)) await send('touchMove', [q]); await send('touchEnd', []); await idle();
  let c1 = await camOf(), h1 = (await hand()).g;
  ok(Math.abs(c1.yaw - c0.yaw) > 0.4, 'brick in hand, finger beside it: the view turns (yaw ' + c0.yaw.toFixed(2) + ' -> ' + c1.yaw.toFixed(2) + ')');
  ok(h1.x === h0.x && h1.y === h0.y && h1.z === h0.z, 'and the brick stays where it was');
  hb = await T(() => BF.mobil._t.handBox()); const f = [hb.fx, hb.fy + 4];
  await send('touchStart', [f]); for (const q of line(f, [f[0] + 70, f[1] - 50], 8)) { await send('touchMove', [q]); await X.sleep(12); } await send('touchEnd', []); await idle();
  let c2 = await camOf(), h2 = (await hand()).g;
  ok(c2.yaw === c1.yaw && c2.pitch === c1.pitch, 'finger on the brick: the view does not turn');
  ok(h2.x !== h1.x || h2.z !== h1.z || h2.y !== h1.y, 'and the brick moves (' + [h1.x, h1.y, h1.z] + ' -> ' + [h2.x, h2.y, h2.z] + ')');
  const N0 = await T(() => BF.mobil._t.sub().pieces.length);
  await send('touchStart', [[430, 200]]); await send('touchEnd', []); await idle(); const h3 = (await hand()).g, c3 = await camOf();
  ok((h3.x !== h2.x || h3.z !== h2.z) && c3.yaw === c2.yaw && await T(() => BF.mobil._t.sub().pieces.length) === N0, 'a tap beside the brick sends it there; nothing is placed, the view stays');
  await pinch([380, 200], [460, 200], [330, 200], [510, 200]); await idle(); const c4 = await camOf(), h4 = (await hand()).g;
  ok(c4.dist < c3.dist * 0.8 && h4.x === h3.x && h4.z === h3.z, 'two fingers still zoom with a brick in hand, the brick stays');
  // the owner's second report: "moving the part with the arrows, it suddenly goes to very different places". A finger that just misses an arrow
  // (a corner of the pad, its middle, the gap between two buttons, the empty strip of the column) must not reach the view and send the brick away
  const pad = await P.p.locator('.pad').boundingBox(), tools = await P.p.locator('#tools').boundingBox(), acts = await P.p.locator('#turnBtn').boundingBox(), flip = await P.p.locator('#flipBtn').boundingBox();
  const misses = { 'pad corner': [pad.x + 6, pad.y + 6], 'pad corner 2': [pad.x + pad.width - 6, pad.y + pad.height - 6], 'pad middle': [pad.x + pad.width / 2, pad.y + pad.height / 2],
    'gap between two buttons': [(acts.x + acts.width + flip.x) / 2, acts.y + acts.height / 2], 'empty strip under the pad': [tools.x + 4, pad.y + pad.height + 6] };
  for (const k in misses) { const b0 = (await hand()).g; await send('touchStart', [misses[k]]); await send('touchEnd', []); await idle(); const b1 = (await hand()).g;
    ok(b1.x === b0.x && b1.y === b0.y && b1.z === b0.z, 'a tap on the ' + k + ' leaves the brick where it is'); }
  // and the arrows themselves: each tap moves the brick exactly one stud on the plate
  { const b0 = (await hand()).g; await tap('#nL'); const b1 = (await hand()).g; await tap('#nR'); const b2 = (await hand()).g; await tap('#nU'); const b3 = (await hand()).g;
    const d = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
    ok(d(b0, b1) === 1 && d(b1, b2) === 1 && b2.x === b0.x && b2.z === b0.z && d(b2, b3) === 1, 'left, right, away: one stud each (' + [d(b0, b1), d(b1, b2), d(b2, b3)] + '), left then right comes back'); }
  console.log('errors', JSON.stringify(P.errs)); console.log(bad || P.errs.length ? 'TURN FAIL' : 'TURN OK'); await P.close();
})();
