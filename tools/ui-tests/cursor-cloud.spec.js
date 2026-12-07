const { test, expect } = require('@playwright/test');

async function show(page, mode) {
  await page.goto('/panel/style.css');
  await page.evaluate((mode) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({
      night: { enabled: false }, shortcuts: [], cursorCloudDemo: mode,
      display: { idleReturnSec: 0, theme: 'cyberpunk', accent: '#FF1E3C', language: 'es' },
      pages: [{ id: 'work', title: 'AI', widgets: [
        { id: 'cloud', type: 'cursor-cloud', x: 0, y: 0, w: 12, h: 6 },
      ] }],
    }));
  }, mode);
  await page.goto('/panel/');
}

test('a missing key tells where to add it', async ({ page }) => {
  await show(page, 'nokey');
  await expect(page.locator('.cc-name')).toHaveText('Falta API key');
  await expect(page.locator('.cc-sub')).toContainText('Ajustes');
});

test('no agents uses the empty line', async ({ page }) => {
  await show(page, 'empty');
  await expect(page.locator('.empty')).toHaveText('Sin agentes en la nube');
});

test('agents show the repo, branch and a running state', async ({ page }) => {
  await show(page, 'list');
  await expect(page.locator('.cc-name').first()).toHaveText('OBS deck icons');
  await expect(page.locator('.cc-row').first()).toContainText('juangz1912/astra-panel');
  await expect(page.locator('.cc-row').first()).toContainText('cursor/deck-icons-only-4f60');
  await expect(page.locator('.cc-status.running')).toHaveText('En curso');
  await expect(page.locator('.cc-pr')).toHaveText('PR');
});
