const { test, expect } = require('@playwright/test');

test.use({ timezoneId: 'UTC', locale: 'en-US' });

// The phone's clock can be months off. The widget follows the computer's zone from the state.
test('the clock shows the computer time in America/Bogota', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-09-10T14:04:00Z') });
  await page.goto('/panel/');
  await page.clock.setFixedTime(new Date('2026-09-10T14:04:00Z'));
  await page.evaluate(async () => {
    const m = await import('/panel/main.js');
    const { W } = await import('/panel/registry.js');
    m.applyState({
      ts: Date.parse('2026-12-06T21:22:00-05:00'),
      tz: 'America/Bogota',
      tzOffsetMin: -300,
      pc: {},
      events: [],
    });
    const box = document.createElement('section');
    box.id = 'clock-fixture';
    document.body.append(box);
    const widget = W.clock.create(box, { o: { status: false, weather: false, date: true }, page: { id: 'fixture' }, w: { id: 'clock' } });
    widget.update('tick');
  });
  const box = page.locator('#clock-fixture');
  await expect(box.locator('.hh')).toHaveText('21');
  await expect(box.locator('.mm')).toHaveText('22');
  await expect(box.locator('.date')).toContainText(/December/);
  await expect(box.locator('.date')).toContainText('6');
  await expect(box.locator('.date')).not.toContainText(/September/);
});
