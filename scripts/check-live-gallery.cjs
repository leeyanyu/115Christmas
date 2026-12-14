const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

async function check() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--disable-gpu', '--enable-unsafe-swiftshader'] });
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: width < 500 });
      // Simulate a stale Pages manifest in this browser only.
      const testUpdate = width === 390 && Number(process.env.EXPECTED) > 0;
      if (testUpdate) {
        await page.route('**/gallery.json?*', async route => {
          const response = await route.fetch();
          const files = await response.json();
          await route.fulfill({ response, json: files.slice(1) });
        });
      }
      const url = new URL(process.env.PAGE_URL);
      url.searchParams.set('photos', Date.now());
      await page.goto(url.href, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#gallery[open] #photo-wall:not([hidden])', {state:'attached',timeout:15000});
      await page.waitForSelector('#gallery[data-sync="live"], #gallery[data-sync="fallback"], #gallery[data-sync="partial"]',
        { state: 'attached', timeout: 50000 });
      const state = await page.locator('#gallery').getAttribute('data-sync');
      if (state !== 'live') console.error('::error::Live gallery check returned ' + state);
      assert.equal(state, 'live');
      if (testUpdate) assert.ok(await page.locator('#photo-wall img[src^="data:image/"]').count() > 0);
      const count = await page.locator('#photo-wall img').count();
      console.log(width, count);
      assert.equal(count, Number(process.env.EXPECTED));
      assert.ok((await page.locator('#gallery-title').innerText()).includes(count + ' 張'));
      if (count) {
        await page.locator('#photo-wall img').evaluateAll(images => Promise.all(images.map(img => {
          img.loading = 'eager';
          return img.decode();
        })));
        const last = page.locator('#photo-wall button').last();
        await last.scrollIntoViewIfNeeded();
        assert.ok((await last.boundingBox()).y < 800);
        await last.click();
        await page.locator('#photo-viewer[open] img').evaluate(img => img.decode());
        assert.equal(await page.locator('#photo-viewer img').getAttribute('alt'), '晚會花絮照片 ' + count);
      }
      await page.close();
    }
  } finally { await browser.close(); }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
