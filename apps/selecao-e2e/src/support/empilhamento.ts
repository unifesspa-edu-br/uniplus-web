import { expect, type Locator } from '@playwright/test';

/** Lado a lado, o segundo valor começa na altura do primeiro. */
export async function comecaAbaixo(primeiro: Locator, segundo: Locator): Promise<boolean> {
  await expect(segundo).toBeVisible();
  const [deCima, deBaixo] = await Promise.all([primeiro.boundingBox(), segundo.boundingBox()]);
  if (!deCima || !deBaixo) return false;
  return deBaixo.y >= deCima.y + deCima.height - 1;
}
