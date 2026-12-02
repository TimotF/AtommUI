import { expect, test } from '@playwright/test';

for (const hasTouch of [false, true]) {
  test(`guide beacon remains clickable at 320px with ${hasTouch ? 'touch' : 'a mouse'}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 800 }, hasTouch });
    try {
      const page = await context.newPage();
      await page.goto('/?harmonisation');
      await page.addStyleTag({ content: '#demo-settings { position:fixed; inset:540px 28px auto 28px; }' });
      await page.getByRole('button', { name: 'Me guider' }).click();
      const card = page.getByRole('dialog');
      const beacon = page.getByRole('button', { name: /Conseil : Des réglages/ });
      const target = hasTouch ? 44 : 28;
      await expect(card).toBeVisible();
      await expect.poll(() => beacon.evaluate((element, size) => {
        const bounds = element.getBoundingClientRect();
        const points = [2, size / 2, size - 2];
        return bounds.width === size && bounds.height === size &&
          points.every(x => points.every(y => element.contains(document.elementFromPoint(bounds.left + x, bounds.top + y))));
      }, target)).toBe(true);
      if (hasTouch) await beacon.tap({ position: { x: target / 2, y: 3 } });
      else await beacon.click({ position: { x: target / 2, y: 3 } });
      await expect(card).toHaveCount(0);
      await beacon.press('Enter');
      await expect(card).toBeVisible();
    } finally {
      await context.close();
    }
  });
}
