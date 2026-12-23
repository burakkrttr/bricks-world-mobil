/* Bricks World Mobil: the texts only the phone version has, in both languages, added to the shared dictionaries (shared/i18n.js is a copy and is
   never edited). Set, chapter and part names come from the shared data. "Bricks World Mobil" is a name and stays the same in both. */
(function () {
  'use strict';
  var EN = {
    'm.sub': 'Pick a set and build it from its booklet',
    'm.outOf': '{n} / {total} bricks', 'm.big': 'Large set', 'm.huge': 'Very large set',
    'm.menu': 'Menu', 'm.sets': 'Back to the sets', 'm.step': 'Step {s} / {n}',
    'm.prev': 'Previous step', 'm.next': 'Next step', 'm.enlarge': 'See the step picture large', 'm.closeBook': 'Close the booklet',
    'm.pinch': 'Pinch to zoom, drag to move.', 'm.zoomIn': 'Zoom in', 'm.zoomOut': 'Zoom out',
    'm.turn': 'Rotate', 'm.flip': 'Flip', 'm.undo': 'Undo', 'm.off': 'Take off', 'm.place': 'Place',
    'm.stud': '1 stud', 'm.up': 'One stud away', 'm.down': 'One stud nearer', 'm.left': 'One stud left', 'm.right': 'One stud right',
    'm.view': 'Reset view', 'm.box': 'Brick box', 'm.tile': '{name}, {n} left', 'm.tools': 'Tools for the brick in hand', 'm.scene': '3D building area',
    'm.takeFirst': 'Take a brick from the box first.', 'm.noRoom': 'No room there.', 'm.edge': 'It cannot go further that way.',
    'm.none.one': 'The only one is already placed.', 'm.none.other': 'All {n} are already placed.',
    'm.offHint': 'Tap a brick to take it off',
    'm.lang': 'Language', 'm.sound': 'Sound', 'm.on': 'On', 'm.offWord': 'Off', 'm.gfx': 'Graphics', 'm.low': 'Low', 'm.high': 'High',
    'm.compare': 'Compare', 'm.reset': 'Reset this set', 'm.close': 'Close',
    'm.resetQ': 'Take every brick of this set off?', 'm.resetT': 'All {n} bricks go back into the box and you start at step 1. Undo brings them back until you leave the set.', 'm.resetYes': 'Reset', 'm.keep': 'Keep building',
    'm.liveDiff.one': '{n} brick differs (amber)', 'm.liveDiff.other': '{n} bricks differ (amber)', 'm.liveNone': 'No bricks differ', 'm.liveMissing.one': '{n} still missing', 'm.liveMissing.other': '{n} still missing',
    'm.cmpTitle': 'Compared with the booklet', 'm.cmpSame': 'No brick differs so far.', 'm.cmpDiff.one': '{n} brick differs', 'm.cmpDiff.other': '{n} bricks differ',
    'm.cmpMarked': 'Marked in amber on the model.', 'm.cmpNone': 'No bricks are placed yet.', 'm.inBox.one': '{n} brick is still in the box.', 'm.inBox.other': '{n} bricks are still in the box.',
    'm.finPerfect': 'Your {name} is finished!', 'm.finAll': 'Exactly as in the booklet, all {n} bricks.', 'm.finRight': '{n} of {total} bricks are exactly as in the booklet.',
    'm.otherColour': 'other colour', 'm.otherPlace': 'other place or turn', 'm.look': 'Look at the model', 'm.openStep': 'Open step {n}',
    'm.rotate': 'Turn your phone sideways', 'm.rotateT': 'Bricks World Mobil is played in landscape.',
    'm.nogl': '3D is not available', 'm.noglT': 'This browser could not start 3D graphics (WebGL). Try another browser.'
  };
  var TR = {
    'm.sub': 'Bir set seç, kılavuzuna bakarak kur',
    'm.outOf': '{n} / {total} tuğla', 'm.big': 'Büyük set', 'm.huge': 'Çok büyük set',
    'm.menu': 'Menü', 'm.sets': 'Setlere dön', 'm.step': 'Adım {s} / {n}',
    'm.prev': 'Önceki adım', 'm.next': 'Sonraki adım', 'm.enlarge': 'Adım resmini büyüt', 'm.closeBook': 'Kılavuzu kapat',
    'm.pinch': 'İki parmakla yakınlaştır, sürükleyerek gezdir.', 'm.zoomIn': 'Yakınlaştır', 'm.zoomOut': 'Uzaklaştır',
    'm.turn': 'Döndür', 'm.flip': 'Çevir', 'm.undo': 'Geri al', 'm.off': 'Sök', 'm.place': 'Yerleştir',
    'm.stud': '1 çıtı', 'm.up': 'Bir çıtı ileri', 'm.down': 'Bir çıtı geri', 'm.left': 'Bir çıtı sola', 'm.right': 'Bir çıtı sağa',
    'm.view': 'Görünümü sıfırla', 'm.box': 'Tuğla kutusu', 'm.tile': '{name}, {n} tane kaldı', 'm.tools': 'Eldeki tuğla için araçlar', 'm.scene': '3B yapım alanı',
    'm.takeFirst': 'Önce kutudan bir tuğla al.', 'm.noRoom': 'Orada yer yok.', 'm.edge': 'O yöne daha fazla gidemez.',
    'm.none.one': 'Bundan bir tane vardı, o da yerleştirildi.', 'm.none.other': 'Kutudaki {n} tanenin hepsi yerleştirildi.',
    'm.offHint': 'Sökmek için bir tuğlaya dokun',
    'm.lang': 'Dil', 'm.sound': 'Ses', 'm.on': 'Açık', 'm.offWord': 'Kapalı', 'm.gfx': 'Grafik', 'm.low': 'Düşük', 'm.high': 'Yüksek',
    'm.compare': 'Karşılaştır', 'm.reset': 'Bu seti sıfırla', 'm.close': 'Kapat',
    'm.resetQ': 'Bu setin bütün tuğlaları sökülsün mü?', 'm.resetT': '{n} tuğla kutuya geri döner ve 1. adımdan başlarsın. Setten çıkana kadar “Geri al” hepsini geri getirir.', 'm.resetYes': 'Sıfırla', 'm.keep': 'Kurmaya devam et',
    'm.liveDiff.one': '{n} tuğla farklı (turuncu)', 'm.liveDiff.other': '{n} tuğla farklı (turuncu)', 'm.liveNone': 'Farklı tuğla yok', 'm.liveMissing.one': '{n} tuğla eksik', 'm.liveMissing.other': '{n} tuğla eksik',
    'm.cmpTitle': 'Kılavuzla karşılaştırma', 'm.cmpSame': 'Şu ana kadar farklı tuğla yok.', 'm.cmpDiff.one': '{n} tuğla farklı', 'm.cmpDiff.other': '{n} tuğla farklı',
    'm.cmpMarked': 'Modelde turuncuyla işaretli.', 'm.cmpNone': 'Henüz yerleştirilmiş tuğla yok.', 'm.inBox.one': 'Kutuda {n} tuğla kaldı.', 'm.inBox.other': 'Kutuda {n} tuğla kaldı.',
    'm.finPerfect': '{name} tamamlandı!', 'm.finAll': '{n} tuğlanın hepsi kılavuzdakiyle aynı.', 'm.finRight': '{total} tuğladan {n|poss} kılavuzdakiyle aynı.',
    'm.otherColour': 'rengi farklı', 'm.otherPlace': 'yeri ya da yönü farklı', 'm.look': 'Modele bak', 'm.openStep': '{n}. adımı aç',
    'm.rotate': 'Telefonunu yan çevir', 'm.rotateT': 'Bricks World Mobil yatay ekranda oynanır.',
    'm.nogl': '3B kullanılamıyor', 'm.noglT': 'Bu tarayıcı 3B grafikleri (WebGL) başlatamadı. Başka bir tarayıcı dene.'
  };
  if (typeof BF !== 'undefined' && BF.i18n) { Object.keys(EN).forEach(function (k) { BF.i18n.EN[k] = EN[k]; }); Object.keys(TR).forEach(function (k) { BF.i18n.TR[k] = TR[k]; }); }
  if (typeof module !== 'undefined') module.exports = { EN: EN, TR: TR };
})();
