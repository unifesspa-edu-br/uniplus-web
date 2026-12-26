import { expect, type Locator } from '@playwright/test';

const LADO_MINIMO_DO_TOQUE = 44;

/**
 * Em tela estreita, o anexar é um botão com área de toque suficiente, e o nome que o leitor de tela
 * anuncia não fala em arrastar.
 */
export async function conferirBotaoDeAnexar(botao: Locator, nome: RegExp): Promise<void> {
  await expect(botao).toHaveAccessibleName(nome);
  await expect(botao).not.toHaveAccessibleName(/Arraste/);
  const caixa = await botao.boundingBox();
  expect(caixa?.width).toBeGreaterThanOrEqual(LADO_MINIMO_DO_TOQUE);
  expect(caixa?.height).toBeGreaterThanOrEqual(LADO_MINIMO_DO_TOQUE);
}
