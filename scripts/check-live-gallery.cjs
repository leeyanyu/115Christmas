const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

async function check() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--disable-gpu', '--enable-unsafe-swiftshader'] });
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: width < 500 });
      const url = new URL(process.env.PAGE_URL);
      url.searchParams.set('photos', Date.now());
      await page.goto(url.href, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#gallery[open] #photo-wall:not([hidden])', {state:'attached',timeout:15000});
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
