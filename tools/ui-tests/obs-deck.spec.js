const { test, expect } = require('@playwright/test');

const DECK = {
  connected: true,
  scene: 'Juego',
  scenes: ['Empezando pronto', 'Juego', 'Camara', 'Vuelvo enseguida', 'Finalizando', '_Overlay juego', '_Cam redonda'],
  inputs: [
    { id: 'CAM', name: 'CAM', volume: 80, muted: false },
    { id: 'Mic/Aux', name: 'Mic/Aux', volume: 70, muted: true },
    { id: 'Desktop', name: 'Desktop', volume: 60, muted: false },
  ],
  streaming: true, recording: true, recordPaused: false, streamMs: 754000, recordMs: 754000,
};

async function show(page, options = {}) {
  const shots = [];
  page.on('request', (req) => { if (req.url().includes('scene-shot')) shots.push(req.url()); });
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
  await page.waitForTimeout(300);
  expect(shots, 'the deck does not ask OBS for screenshots').toEqual([]);
  return shots;
}

test('the deck is icon keys for scenes, stream and record', async ({ page }) => {
  await show(page, { control: true, showHidden: false });
  const labels = await page.locator('.od-scenes .od-label').allTextContents();
  expect(labels).toEqual(['Empezando pronto', 'Juego', 'Camara', 'Vuelvo enseguida', 'Finalizando']);
  await expect(page.locator('.od-scenes .od-key.cur .od-label')).toHaveText('Juego');
  await expect(page.locator('.od-scenes img, img.od-shot')).toHaveCount(0);
  await expect(page.locator('.od-key[data-act="mute"]')).toHaveCount(0);
  await expect(page.locator('.od-key[data-act="record"]')).toHaveClass(/live/);
  await expect(page.locator('.od-key[data-act="stream"]')).toHaveClass(/live/);
  await expect(page.locator('.od-key[data-act="stream"] .od-time')).toHaveText(/\d+:\d\d/);
  await expect(page.locator('.od-key.live').first()).toHaveCSS('background-color', 'rgb(255, 30, 60)');
  await expect(page.locator('.od-key.live').first()).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.od-key.cur')).toHaveCSS('box-shadow', /rgb\(255,\s*30,\s*60\)/);
  const kinds = await page.locator('.od-scenes svg.od-glyph').evaluateAll((nodes) => nodes.map((n) => n.dataset.kind));
  expect(kinds).toEqual(['clock', 'game', 'cam', 'coffee', 'flag']);
});

test('scene names pick the glyph', async ({ page }) => {
  await page.goto('/panel/');
  const kinds = await page.evaluate(async () => {
    const { sceneIconKind } = await import('/panel/widgets/obs-deck.js');
    return ['Empezando pronto', 'Juego', 'Cámara', 'Vuelvo enseguida', 'Finalizando', 'Chat', 'Otro'].map(sceneIconKind);
  });
  expect(kinds).toEqual(['clock', 'game', 'cam', 'coffee', 'flag', 'chat', 'layers']);
});

test('helper scenes and the mixer stay hidden until their settings are on', async ({ page }) => {
  await show(page, { control: true, showHidden: true, showMixer: true });
  await expect(page.locator('.od-scenes .od-label', { hasText: '_Overlay juego' })).toBeVisible();
  await expect(page.locator('.od-key.muted .od-label')).toHaveText('Mic/Aux');
  await expect(page.locator('.od-controls')).toHaveClass(/mix/);
});
