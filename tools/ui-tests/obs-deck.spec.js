const { test, expect } = require('@playwright/test');

const DECK = {
  connected: true,
  scene: 'Juego',
  scenes: ['Empezando pronto', 'Juego', 'Camara', 'Vuelvo enseguida', 'Finalizando', '_Overlay juego', '_Cam redonda'],
  inputs: [
    { id: 'CAM', name: 'CAM', volume: 80, muted: false },
    { id: 'Mic/Aux', name: 'Mic/Aux', volume: 70, muted: true },
  ],
  streaming: true, recording: false, recordPaused: false, streamMs: 125000, recordMs: 0,
};

async function show(page, options = {}) {
  await page.goto('/panel/style.css');
  await page.evaluate(({ options, deck }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({
      night: { enabled: false }, shortcuts: [],
      obsDeck: deck,
      display: { idleReturnSec: 0, theme: 'cyberpunk', accent: '#FF1E3C' },
      pages: [{ id: 'stream-deck', title: 'Stream', widgets: [
        { id: 'deck', type: 'obs-deck', x: 0, y: 0, w: 12, h: 6, options },
      ] }],
    }));
  }, { options, deck: DECK });
  await page.goto('/panel/');
  await expect(page.locator('.od-key').first()).toBeVisible();
}

test('the deck hides helper scenes and shows picture keys for the rest', async ({ page }) => {
  await show(page, { control: true, showHidden: false });
  const labels = await page.locator('.od-scenes .od-label').allTextContents();
  expect(labels).toEqual(['Empezando pronto', 'Juego', 'Camara', 'Vuelvo enseguida', 'Finalizando']);
  await expect(page.locator('.od-scenes .od-key.cur .od-label')).toHaveText('Juego');
  await expect(page.locator('.od-key[data-act="record"] svg')).toBeVisible();
  await expect(page.locator('.od-key[data-act="stream"]')).toHaveClass(/live/);
  await expect(page.locator('.od-key[data-act="stream"] .od-time')).toHaveText(/\d+:\d\d/);
  await expect(page.locator('.od-key.muted .od-label')).toHaveText('Mic/Aux');
  await expect(page.locator('.od-controls .deck-channel')).toHaveCount(0);
  // active scene uses the red accent, not the stock yellow
  await expect(page.locator('.od-key.cur')).toHaveCSS('box-shadow', /rgb\(255,\s*30,\s*60\)/);
  const kinds = await page.locator('.od-scenes svg.od-glyph').evaluateAll((nodes) => nodes.map((n) => n.dataset.kind));
  expect(kinds).toEqual(['clock', 'game', 'cam', 'coffee', 'flag']);
});

test('a black thumbnail is blank and a varied one is not', async ({ page }) => {
  await page.goto('/panel/');
  const result = await page.evaluate(async () => {
    const { shotIsBlank, sceneIconKind } = await import('/panel/widgets/obs-deck.js');
    const black = new Uint8ClampedArray(16 * 4);
    const dark = new Uint8ClampedArray(16 * 4);
    dark.fill(12);
    const varied = new Uint8ClampedArray(16 * 4);
    for (let i = 0; i < varied.length; i += 4) { varied[i] = (i * 17) % 256; varied[i + 1] = 40; varied[i + 2] = 180; varied[i + 3] = 255; }
    return {
      black: shotIsBlank(black), dark: shotIsBlank(dark), varied: shotIsBlank(varied),
      kinds: ['Empezando pronto', 'Juego', 'Cámara', 'Vuelvo enseguida', 'Finalizando', 'Chat', 'Otro'].map(sceneIconKind),
    };
  });
  expect(result.black).toBe(true);
  expect(result.dark).toBe(true);
  expect(result.varied).toBe(false);
  expect(result.kinds).toEqual(['clock', 'game', 'cam', 'coffee', 'flag', 'chat', 'layers']);
});

test('helper scenes can be shown, and reduced motion does not pulse the live key', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, { control: true, showHidden: true });
  await expect(page.locator('.od-scenes .od-label', { hasText: '_Overlay juego' })).toBeVisible();
  await expect(page.locator('.od-key.live')).toHaveCSS('animation-name', 'none');
});
