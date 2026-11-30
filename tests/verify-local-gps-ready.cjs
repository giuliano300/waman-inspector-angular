const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage();
    let forbidden = 0;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (/\/TrackInspectorDemo\/(Start|Stop)/i.test(url.pathname) || url.hostname.endsWith('waman.app')) {
        forbidden++;
        return route.abort();
      }
      return route.continue();
    });
    await page.goto('http://localhost:4211/login');
    await page.getByLabel('Email address').fill('qa-gps-20261130@example.invalid');
    await page.getByLabel('Password', { exact: true }).fill(process.env.QA_GPS_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('**/dashboard');
    await page.goto('http://localhost:4211/inspection-plan');
    await page.getByRole('heading', { name: 'QA GPS test location 20261130', exact: true }).waitFor();
    await page.getByRole('heading', { name: 'Tracking active', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Start tracking', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Stop tracking', exact: true }).count(), 1);
    assert.equal(await page.getByRole('button', { name: 'Stop tracking', exact: true }).isDisabled(), true);
    assert.equal(await page.getByRole('button', { name: 'Open inspection', exact: true }).count(), 1);
    await page.reload();
    await page.getByRole('heading', { name: 'Tracking active', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Start tracking', exact: true }).count(), 0);
    assert.equal(forbidden, 0, 'No Start/Stop or production request is allowed in readiness checks');
    if (process.env.QA_GPS_SCREENSHOT) await page.screenshot({ path: process.env.QA_GPS_SCREENSHOT, fullPage: true });
    console.log('PASS real local login, active daily tracking survives reload, one Stop control, Open inspection on the visit. No Start/Stop sent.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
