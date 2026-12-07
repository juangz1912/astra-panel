const { test, expect } = require('@playwright/test');

async function show(page, display = {}) {
  await page.goto('/panel/style.css');
  await page.evaluate((display) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [
      { id: 'lights', label: 'Lights', icon: '💡', color: '#FCEE0A' },
      { id: 'mic', label: 'Mic', icon: '🎙️', color: '#00F0FF' },
    ], display: { idleReturnSec: 0, ...display },
      pages: [{ id: 'theme', title: 'Theme', widgets: [
        { id: 'clock', type: 'clock', x: 0, y: 0, w: 4, h: 3, options: { weather: false } },
        { id: 'cpu', type: 'stat', x: 4, y: 0, w: 4, h: 3, options: { metric: 'cpu' } },
        { id: 'keys', type: 'shortcuts', x: 8, y: 0, w: 4, h: 3, options: { columns: 2 } },
        { id: 'obs', type: 'obs', x: 0, y: 3, w: 6, h: 3, options: { control: true } },
        { id: 'mix', type: 'obs-mixer', x: 6, y: 3, w: 6, h: 3, options: {} },
      ] }] }));
  }, display);
  await page.goto('/panel/');
  await expect(page.locator('.w-stat').first()).toBeVisible();
}

test('the cyberpunk theme reaches the page and uses its yellow unless an accent is chosen', async ({ page }) => {
  await show(page, { theme: 'cyberpunk' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'cyberpunk');
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'cyberpunk');
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))).toBe('rgb(252, 238, 10)');
  const title = page.locator('.w-title').first();
  await expect(title).toHaveCSS('text-transform', 'uppercase');
  expect(await title.evaluate((n) => getComputedStyle(n).fontFamily)).toMatch(/Arial Narrow|Roboto Condensed|Segoe UI|Roboto|system-ui/);
  expect(await page.locator('.w.card').first().evaluate((n) => getComputedStyle(n).clipPath)).not.toBe('none');
  expect(await page.locator('.key').first().evaluate((n) => getComputedStyle(n).clipPath)).not.toBe('none');

  await show(page, { theme: 'cyberpunk', accent: '#3366ff' });
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))).toBe('rgb(51, 102, 255)');
});

test('remove animations and e-ink drop the title glitch', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, { theme: 'cyberpunk' });
  await expect(page.locator('.w-title').first()).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(async () => {
    const m = await import('/panel/main.js');
    m.cfg.display.eInk = true;
    m.applyDisplay();
  });
  await expect(page.locator('html')).toHaveClass(/e-ink/);
  await expect(page.locator('.w-title').first()).toHaveCSS('animation-name', 'none');
});
