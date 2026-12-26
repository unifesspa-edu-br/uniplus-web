import { expect, type Locator } from '@playwright/test';

export async function conferirBotaoInteiro(botao: Locator, recipiente: Locator): Promise<void> {
  await expect(botao).toBeVisible();
  await expect(recipiente).toBeVisible();
  await expect
    .poll(async () => {
      const area = await recipiente.boundingBox();
      const alvo = await botao.boundingBox();
      if (!area || !alvo) return false;
      return areaDoBotaoEstaInteiraNoRecipiente(alvo, area);
    })
    .toBe(true);
}

function areaDoBotaoEstaInteiraNoRecipiente(
  alvo: NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>,
  area: NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>,
): boolean {
  return (
    alvo.x >= area.x &&
    alvo.y >= area.y &&
    alvo.x + alvo.width <= area.x + area.width &&
    alvo.y + alvo.height <= area.y + area.height
  );
}
