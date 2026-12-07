const { test, expect } = require('@playwright/test');

// A page video behind the widgets: muted, looping, dimmed, never blurred. Playback stops off that page, at night,
// in the background and when motion is removed. The bytes are mocked; the element is what the phone draws.
const PAGE = (photoBg, extra = {}) => ({ id: 'bg', title: 'Background', enabled: true, photoBg, ...extra, widgets: [
  { id: 'note', type: 'note', x: 0, y: 0, w: 6, h: 6, options: { text: 'Video sample' } } ] });

async function show(page, pages, display = {}) {
  await page.goto('/panel/style.css');
  await page.evaluate(({ pages, display }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [], display: { idleReturnSec: 0, ...display }, pages }));
  }, { pages, display });
  await page.goto('/panel/');
  await expect(page.locator('.w-note').first()).toBeVisible();
}

test('a stalled page video is started again from the beginning', async ({ page }) => {
  await page.route('**/agent/api/page-video*', (route) => route.fulfill({ body: Buffer.from('not-a-real-video'), contentType: 'video/mp4' }));
  await show(page, [PAGE({ enabled: true, dim: 60, source: 'video' }, { pictureRev: '9' })]);
  const state = await page.evaluate(async () => {
    const m = await import('/panel/main.js');
    m.setNight(false);
    const v = document.querySelector('video.page-bg-video');
    let paused = false, time = 4;
    Object.defineProperty(v, 'paused', { configurable: true, get: () => paused });
    Object.defineProperty(v, 'ended', { configurable: true, get: () => false });
    Object.defineProperty(v, 'readyState', { configurable: true, get: () => 4 });
    Object.defineProperty(v, 'seeking', { configurable: true, get: () => false });
    Object.defineProperty(v, 'currentTime', { configurable: true, get: () => time, set: (n) => { time = n; v.dataset.seek = String(n); } });
    v.play = () => { paused = false; v.dataset.state = 'play'; return Promise.resolve(); };
    v.dataset.watchT = '4';
    v.dataset.watchAt = String(Date.now() - 4000);
    m.watchBackgroundVideo();
    return { seek: v.dataset.seek, state: v.dataset.state };
  });
  expect(state.seek).toBe('0');
  expect(state.state).toBe('play');
});

test('a page video that pauses at the end is started again', async ({ page }) => {
  await page.route('**/agent/api/page-video*', (route) => route.fulfill({ body: Buffer.from('not-a-real-video'), contentType: 'video/mp4' }));
  await show(page, [PAGE({ enabled: true, dim: 60, source: 'video' }, { pictureRev: '9' })]);
  const state = await page.evaluate(async () => {
    const m = await import('/panel/main.js');
    m.setNight(false);
    const v = document.querySelector('video.page-bg-video');
    let paused = true, time = 21;
    Object.defineProperty(v, 'paused', { configurable: true, get: () => paused });
    Object.defineProperty(v, 'ended', { configurable: true, get: () => false });
    Object.defineProperty(v, 'duration', { configurable: true, get: () => 21 });
    Object.defineProperty(v, 'readyState', { configurable: true, get: () => 4 });
    Object.defineProperty(v, 'seeking', { configurable: true, get: () => false });
    Object.defineProperty(v, 'currentTime', { configurable: true, get: () => time, set: (n) => { time = n; v.dataset.seek = String(n); } });
    v.play = () => { paused = false; v.dataset.state = 'play'; return Promise.resolve(); };
    v.dataset.played = '1';
    m.watchBackgroundVideo();
    return { seek: v.dataset.seek, state: v.dataset.state, paused };
  });
  expect(state.seek).toBe('0');
  expect(state.state).toBe('play');
});

test('a page video is a muted loop under the dim, with no blur', async ({ page }) => {
  await page.route('**/agent/api/page-video*', (route) => route.fulfill({ body: Buffer.from('not-a-real-video'), contentType: 'video/mp4' }));
  await show(page, [PAGE({ enabled: true, dim: 60, blur: 8, source: 'video' }, { pictureRev: '9019088123725100162' })]);
  const video = page.locator('video.page-bg-video');
  await expect(video).toHaveCount(1);
  await expect(page.locator('.page-bg-img')).toHaveCount(0);
  expect(await video.getAttribute('src')).toBe('/agent/api/page-video?page=bg&v=9019088123725100162');
  expect(await video.evaluate((n) => ({ muted: n.muted, loop: n.loop, playsInline: n.playsInline, autoplay: n.autoplay }))).toEqual({ muted: true, loop: true, playsInline: true, autoplay: true });
  expect(await video.evaluate((n) => getComputedStyle(n).filter)).toBe('none');
  expect(await page.locator('.page-bg-dim').evaluate((n) => getComputedStyle(n).backgroundColor)).toBe('rgba(0, 0, 0, 0.6)');
});

test('the video pauses off its page, at night and in the background, then resumes', async ({ page }) => {
  await page.route('**/agent/api/page-video*', (route) => route.fulfill({ body: Buffer.from('not-a-real-video'), contentType: 'video/mp4' }));
  const other = { id: 'next', title: 'Next', enabled: true, widgets: [{ id: 'note2', type: 'note', x: 0, y: 0, w: 6, h: 6, options: { text: 'Other' } }] };
  await show(page, [PAGE({ enabled: true, dim: 45, source: 'video' }, { pictureRev: '7' }), other]);
  // the default night window is 00:30–07:30, and a config that turns night off arrives after the first paint
  await page.evaluate(async () => (await import('/panel/main.js')).setNight(false));
  await page.evaluate(() => {
    const v = document.querySelector('video.page-bg-video');
    let paused = true;
    Object.defineProperty(v, 'paused', { configurable: true, get: () => paused });
    v.play = () => { paused = false; v.dataset.state = 'play'; return Promise.resolve(); };
    v.pause = () => { paused = true; v.dataset.state = 'pause'; };
  });
  await page.evaluate(async () => (await import('/panel/main.js')).syncBackgroundMedia());
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('play');

  await page.evaluate(async () => (await import('/panel/main.js')).goPage(1, true));
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('pause');
  await page.evaluate(async () => (await import('/panel/main.js')).goPage(0, true));
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('play');

  await page.evaluate(async () => (await import('/panel/main.js')).setNight(true));
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('pause');
  await page.evaluate(async () => (await import('/panel/main.js')).setNight(false));
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('play');

  await page.evaluate(() => window.onAppPause(true));
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('pause');
  expect(await page.evaluate(() => { window.onAppPause(false); return document.querySelector('video.page-bg-video').dataset.state; })).toBe('play');
});

test('e-ink and reduced motion keep the video paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/agent/api/page-video*', (route) => route.fulfill({ body: Buffer.from('not-a-real-video'), contentType: 'video/mp4' }));
  await show(page, [PAGE({ enabled: true, source: 'video' }, { pictureRev: '1' })]);
  await page.evaluate(async () => (await import('/panel/main.js')).setNight(false));
  await page.evaluate(() => {
    const v = document.querySelector('video.page-bg-video');
    let paused = true;
    Object.defineProperty(v, 'paused', { configurable: true, get: () => paused });
    v.play = () => { paused = false; v.dataset.state = 'play'; return Promise.resolve(); };
    v.pause = () => { paused = true; v.dataset.state = 'pause'; };
  });
  await page.evaluate(async () => (await import('/panel/main.js')).syncBackgroundMedia());
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).not.toBe('play');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(async () => (await import('/panel/main.js')).syncBackgroundMedia());
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('play');
  await page.evaluate(async () => {
    const m = await import('/panel/main.js');
    m.cfg.display.eInk = true;
    m.applyDisplay();
  });
  expect(await page.locator('video.page-bg-video').getAttribute('data-state')).toBe('pause');
});

test('a wallpaper video uses the video route and is not blurred', async ({ page }) => {
  await page.route('**/agent/api/page-video*', (route) => route.fulfill({ body: Buffer.from('not-a-real-video'), contentType: 'video/mp4' }));
  await show(page, [PAGE({ enabled: false })], { wallpaper: { dim: 30, blur: 12 } });
  await page.evaluate(async () => {
    const m = await import('/panel/main.js');
    m.cfg.wallpaperRev = '55';
    m.cfg.wallpaperKind = 'video';
    m.applyDisplay();
  });
  const layer = page.locator('#wallpaper.is-video');
  await expect(layer).toHaveCount(1);
  await expect(layer.locator('video')).toHaveAttribute('src', '/agent/api/page-video?v=55');
  expect(await layer.evaluate((el) => getComputedStyle(el).filter)).toBe('none');
  expect(await layer.evaluate((el) => el.style.backgroundImage)).toBe('');
  expect(await layer.evaluate((el) => el.style.getPropertyValue('--wp-blur'))).toBe('0px');
  expect(await layer.evaluate((el) => el.style.getPropertyValue('--wp-dim'))).toBe('0.3');
});

test('settings can choose a video for a page and remembers it', async ({ page }) => {
  await show(page, [PAGE({ enabled: true, dim: 45, blur: 0, source: 'photos' })]);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/settings/#pages');
  const source = page.locator('#peHead select[aria-label="Picture"]');
  await source.selectOption('video');
  await expect(page.locator('#peHead')).toContainText('720p');
  await expect(page.locator('#peHead')).toContainText('60 MB');
  await expect(page.locator('#peHead button', { hasText: 'Choose a video' })).toBeVisible();
  await expect(page.locator('#peHead input[aria-label="Blur"]')).toHaveCount(0);
  await page.locator('#save').click();
  await expect(page.locator('#save')).toBeDisabled();
  const saved = await page.evaluate(async () => (await (await fetch('/api/settings')).json()).pages[0].photoBg);
  expect(saved.source).toBe('video');
  expect(saved.enabled).toBe(true);
});
