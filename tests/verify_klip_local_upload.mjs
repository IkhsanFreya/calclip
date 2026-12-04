import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const tmpFile = path.resolve('tests', 'Valorant 2025.09.17 - 21.15.13.01.mp4');
fs.writeFileSync(tmpFile, Buffer.alloc(4096, 0));

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  let klipPayload = null;
  await page.route('**/api/klip', async (route) => {
    klipPayload = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ proyek: 'test-lokal' }),
    });
  });

  await page.addInitScript(() => localStorage.setItem('calclip_wizard_selesai', 'true'));
  await page.goto('http://127.0.0.1:8799', { waitUntil: 'networkidle' });
  await page.locator('button:has-text("Klip")').first().click();
  await page.waitForTimeout(400);

  const fileInput = page.locator('input[type="file"][accept*="video/mp4"]').first();
  await fileInput.setInputFiles(tmpFile);
  await page.waitForTimeout(1500);

  console.log('KLIP_PAYLOAD_SUMBER:', klipPayload?.sumber);
  if (!klipPayload?.sumber || !klipPayload.sumber.includes('unggahan') || !fs.existsSync(klipPayload.sumber)) {
    throw new Error('Local video was not uploaded to real disk path!');
  }
  fs.unlinkSync(klipPayload.sumber);
  console.log('LOCAL_VIDEO_UPLOAD_E2E_OK');
} finally {
  await browser.close();
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
}
