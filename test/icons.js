// draws icons/icon-*.png from icons/icon.svg (run from /home/claude/test)
const { chromium } = require('playwright'), fs = require('fs'), D = '/home/claude/bw-mobil/icons/';
(async () => { const b = await chromium.launch(), svg = fs.readFileSync(D + 'icon.svg', 'utf8');
  for (const n of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + svg); await p.screenshot({ path: D + 'icon-' + n + '.png' }); }
  await b.close(); })();
