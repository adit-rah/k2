// Headless playtest: load k2.html, capture console errors, run self-tests,
// drive a scripted expedition through the UI, and screenshot key states.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [], warnings = [], logs = [];
  page.on('console', m => {
    const t = m.type(), x = m.text();
    if (t === 'error') errors.push(x);
    else if (t === 'warning') warnings.push(x);
    else logs.push(x);
  });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

  await page.goto('file://' + path.join(__dirname, 'k2.html') + '?seed=7');
  await page.waitForTimeout(2500);

  const st = await page.evaluate(() => {
    const out = { selfTests: {}, bodyText: 0, canvas: null, actions: null, err: null };
    try {
      for (const n of ['Atmos', 'Weather', 'Hazard', 'Gear', 'Engine', 'Render', 'UI']) {
        if (window.K2[n] && window.K2[n].selfTest) {
          const r = window.K2[n].selfTest();
          out.selfTests[n] = { pass: (r.pass || []).length, fail: (r.fail || []).length, fails: (r.fail || []).slice(0, 3) };
        } else out.selfTests[n] = 'missing';
      }
      out.bodyText = document.body.innerText.length;
      const c = document.querySelector('canvas');
      out.canvas = c ? { w: c.width, h: c.height } : null;
      const g = window.__game || (window.K2.__game);
      if (g) out.actions = g.actions().filter(a => a.enabled).map(a => a.id).slice(0, 30);
    } catch (e) { out.err = e.message; }
    return out;
  });

  console.log('=== SELF TESTS IN BROWSER ===');
  console.log(JSON.stringify(st.selfTests, null, 1));
  console.log('bodyText chars:', st.bodyText, ' canvas:', JSON.stringify(st.canvas));
  console.log('enabled actions:', JSON.stringify(st.actions));
  if (st.err) console.log('EVAL ERROR:', st.err);

  await page.screenshot({ path: 'shot_01_start.png' });

  // Click through whatever action buttons exist, 25 times, capturing any thrown error.
  const clicked = [];
  for (let i = 0; i < 25; i++) {
    const btns = await page.$$('button:not([disabled]), [role=button]:not([disabled])');
    if (!btns.length) break;
    const b = btns[i % btns.length];
    let label = '';
    try { label = (await b.innerText()).trim().slice(0, 28); } catch (e) { continue; }
    try { await b.click({ timeout: 1200 }); clicked.push(label); } catch (e) { /* not clickable */ }
    await page.waitForTimeout(120);
    // Dismiss any modal so the next iteration can reach the action list underneath.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
  }
  console.log('clicked:', JSON.stringify(clicked));
  await page.screenshot({ path: 'shot_02_played.png' });

  // Narrow window usability check
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shot_03_narrow.png' });

  console.log('=== CONSOLE ERRORS (' + errors.length + ') ===');
  errors.slice(0, 25).forEach(e => console.log('  ! ' + e.slice(0, 220)));
  console.log('=== WARNINGS (' + warnings.length + ') ===');
  warnings.slice(0, 8).forEach(e => console.log('  ~ ' + e.slice(0, 180)));

  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
