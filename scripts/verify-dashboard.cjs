// Run with: npx electron scripts/verify-dashboard.cjs
const { app, BrowserWindow, ipcMain } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'asset-dashboard-'));
app.setPath('userData', temp);

async function verify() {
  // database.js resolves its dev DB relative to its module, so isolate the service too.
  fs.cpSync(path.join(root, 'main'), path.join(temp, 'main'), { recursive: true });
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(temp, 'node_modules'), 'dir');
  const svc = require(path.join(temp, 'main/assetService'));
  await svc.init();
  for (const method of ['getSettings', 'getLatestAssets', 'getExchangeRates']) {
    ipcMain.handle(method, () => svc[method]());
  }
  const db = await require(path.join(temp, 'main/database')).init();
  db.prepare('DELETE FROM exchange_rates').run();
  const win = new BrowserWindow({ show: false, webPreferences: { preload: path.join(root, 'preload.js') } });
  async function check(total, shares, extra = {}) {
    await win.loadFile(path.join(root, 'renderer/dashboard.html'));
    let state;
    for (let n = 0; n < 100; n++) {
      state = await win.webContents.executeJavaScript(`(() => {
        const ring = document.querySelector('.allocation-ring');
        return {
          total: document.querySelector('#totalAsset')?.textContent,
          date: document.querySelector('.info-card strong')?.textContent,
          shares: Array.from(document.querySelectorAll('.allocation-row strong'), x => x.textContent),
          names: Array.from(document.querySelectorAll('.allocation-row span'), x => x.textContent),
          colors: Array.from(document.querySelectorAll('.allocation-row i'), x => getComputedStyle(x).backgroundColor),
          ring: ring && getComputedStyle(ring).backgroundImage,
          text: document.querySelector('.allocation-preview')?.textContent
        };
      })()`);
      if (state.total === total && state.date === date) break;
      await new Promise(r => setTimeout(r, 40));
    }
    assert.equal(state.date, date);
    assert.equal(state.total, total);
    assert.deepEqual(state.shares, shares);
    if (shares.length) {
      assert.match(state.ring, /conic-gradient/);
      assert.equal(new Set(state.colors).size, shares.length);
      for (const color of state.colors) assert.ok(state.ring.includes(color), state.ring);
    }
    else assert.equal(state.ring, null);
    if (extra.text) assert.ok(state.text.includes(extra.text));
    if (extra.names) assert.deepEqual(state.names, extra.names);
    if (extra.stops) for (const stop of extra.stops) assert.ok(state.ring.includes(stop), state.ring);
    console.log(total, shares.join(', '), extra.text || '');
  }
  let date = '2099-01-01';
  const add = (typeId, amount, currency) => svc.addAsset({ date, typeId, amount, currency });
  function typeId(name) {
    svc.addAssetType(name);
    return svc.getAssetTypes().find(type => type.name === name).id;
  }
  const [jp, stock, cash] = ['JP', 'CN Stock', 'Cash'].map(typeId);
  for (let i = 0; i < 10; i++) add(jp, 200, 'JPY');
  add(stock, 60, 'CNY');
  add(cash, 40, 'CNY');
  svc.upsertExchangeRate({ baseCurrency: 'CNY', quoteCurrency: 'JPY', rate: 20 });
  const shares = ['50%', '30%', '20%'];
  const expected = { names: ['JP', 'CN Stock', 'Cash'], stops: ['50%', '80%'] };
  svc.setSetting('app.display_currency', 'JPY');
  await check('¥4,000', shares, expected);
  svc.setSetting('app.display_currency', 'CNY');
  await check('¥200', shares, expected);
  add(jp, 500, 'USD');
  await check('¥200 (partial)', shares, { text: 'Only assets with available exchange rates' });
  date = '2099-01-02';
  for (let i = 1; i <= 7; i++) add(typeId('T' + i), i, 'CNY');
  await check('¥28', ['25%', '21.43%', '17.86%', '14.29%', '10.71%', '7.14%', '3.57%'], { names: ['T7', 'T6', 'T5', 'T4', 'T3', 'T2', 'T1'] });
  date = '2099-01-03';
  add(typeId('Large'), 99989, 'CNY');
  const small = Array.from({ length: 11 }, (_, i) => 'Small' + i);
  for (const name of small) add(typeId(name), 1, 'CNY');
  await check('¥100,000', ['99.99%', ...small.map(() => '<0.01%')], { names: ['Large', ...small] });
  date = '2099-01-04';
  add(jp, 0, 'JPY');
  await check('¥0', [], { text: 'No allocatable value' });
  db.prepare('DELETE FROM assets').run();
  date = '-';
  await check('¥0', [], { text: 'No allocatable value' });
}

app.whenReady().then(verify).then(() => app.exit(0)).catch(err => { console.error(err); app.exit(1); });
app.on('quit', () => fs.rmSync(temp, { recursive: true, force: true }));
