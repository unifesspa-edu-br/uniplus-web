import type { Page } from '@playwright/test';

export async function ampliarPara200PorCento(pagina: Page): Promise<void> {
  await pagina.setViewportSize({ width: 640, height: 450 });
  await pagina.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
}
