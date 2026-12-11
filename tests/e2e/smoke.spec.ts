import { expect, test } from '@playwright/test';

test('la página carga, pinta un canvas y no hay errores en consola', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');

  await expect(page).toHaveTitle('LAST BACKUP');
  // La escena marca el canvas cuando ha terminado create().
  const canvas = page.locator('#game canvas[data-ready="true"]');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(0);
  expect(box?.height ?? 0).toBeGreaterThan(0);

  // Deja pasar algunos frames ya con la escena activa para capturar errores de renderizado.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let frames = 0;
        const tick = (): void => {
          frames += 1;
          if (frames >= 10) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(errors).toEqual([]);
});
