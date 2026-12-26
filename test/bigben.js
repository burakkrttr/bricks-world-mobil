// Big Ben on the phone: home list, the finished tower in the 3D view, a booklet page with the dials.
const X = require('./lib.js');
(async () => {
  const bb = X.C.BUILDINGS.find ? X.C.BUILDINGS.find(b => b.id === 'bigben') : X.L.byId('bigben'), n = X.L.steps(bb).length;
  let P = await X.open({ init: () => { try { sessionStorage.setItem('bwm.open', 'bigben'); } catch (e) {} }, seed: X.save(s => { s.lang = 'tr'; }) });
  await X.sleep(2500); await P.shot('bb_home.png'); await P.close();
  P = await X.open({ init: () => { try { sessionStorage.setItem('bwm.open', 'bigben'); } catch (e) {} }, seed: X.save(s => { s.lang = 'tr'; s.sets.bigben.pieces = X.upto(bb, n); s.sets.bigben.step = n - 1; }) });
  await X.sleep(2000);
  const st = await P.T(() => ({ keys: Object.keys(BF.mobil._t), busy: BF.mobil._t.busy() }));
  await P.idle(); await X.sleep(4000); await P.shot('bb_full.png');
  console.log('pieces', bb.pieces.length, 'steps', n, 'hooks', st.keys.join(','), 'errs', JSON.stringify(P.errs));
  await P.close();
  P = await X.open({ init: () => { try { sessionStorage.setItem('bwm.open', 'bigben'); } catch (e) {} }, seed: X.save(s => { s.lang = 'tr'; const k = Math.round(n * 0.72); s.sets.bigben.pieces = X.upto(bb, k); s.sets.bigben.step = k; }) });
  await P.idle(); await X.sleep(4000); await P.shot('bb_clock.png'); console.log('errs', JSON.stringify(P.errs)); await P.close();
  process.exit(0);
})().catch(e => { console.log('FATAL', e.message); process.exit(1); });
