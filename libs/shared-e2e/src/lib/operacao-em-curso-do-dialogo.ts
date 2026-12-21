import { expect, type Locator } from '@playwright/test';

import { conferirFraseVisivelNaTela } from './frase-visivel-na-tela';

async function localizarFraseDescrita(
  fechar: Locator,
  dialogo: Locator,
  frase: string,
): Promise<Locator> {
  const identificador = await fechar.getAttribute('aria-describedby');
  expect(identificador, 'A frase deve ter um identificador.').toBeTruthy();
  const elemento = dialogo.locator(`[id="${identificador ?? ''}"]`);
  await expect(elemento, 'Deve haver uma única frase da operação.').toHaveCount(1);
  await expect(elemento, 'A frase deve corresponder ao texto esperado.').toHaveText(frase);
  return elemento;
}

type Caixa = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>;

function conferirPosicaoHorizontal(frase: Caixa, painel: Caixa): void {
  expect(frase.x, 'A frase deve estar dentro da esquerda do painel.').toBeGreaterThanOrEqual(
    painel.x - 1,
  );
  expect(
    frase.x + frase.width,
    'A frase deve estar dentro da direita do painel.',
  ).toBeLessThanOrEqual(painel.x + painel.width + 1);
}

function conferirPosicaoVertical(frase: Caixa, painel: Caixa): void {
  expect(frase.y, 'A frase deve estar dentro do topo do painel.').toBeGreaterThanOrEqual(
    painel.y - 1,
  );
  expect(
    frase.y + frase.height,
    'A frase deve estar dentro da base do painel.',
  ).toBeLessThanOrEqual(painel.y + painel.height + 1);
}

async function conferirCaixas(dialogo: Locator, elemento: Locator): Promise<void> {
  const frase = await elemento.boundingBox();
  const painel = await dialogo.locator('.uni-dialog__panel').boundingBox();
  expect(frase, 'A frase deve ter uma caixa visível.').not.toBeNull();
  expect(painel, 'O painel deve ter uma caixa visível.').not.toBeNull();
  if (!frase || !painel) throw new Error('Não foi possível medir a frase e o painel.');
  expect(frase.width, 'A frase deve ter largura maior que 8 px.').toBeGreaterThan(8);
  expect(frase.height, 'A frase deve ter altura maior que 8 px.').toBeGreaterThan(8);
  conferirPosicaoHorizontal(frase, painel);
  conferirPosicaoVertical(frase, painel);
}

async function conferirLarguraDoPainel(dialogo: Locator): Promise<void> {
  const cabe = await dialogo
    .locator('.uni-dialog__panel')
    .evaluate((painel) => painel.scrollWidth <= painel.clientWidth);
  expect(cabe, 'O painel não deve ter rolagem horizontal.').toBe(true);
}

export async function esperarOperacaoEmCurso(dialogo: Locator, frase: string): Promise<void> {
  const fechar = dialogo.getByRole('button', { name: 'Fechar' });
  await expect(fechar).toHaveAttribute('aria-disabled', 'true');
  await expect(fechar).toHaveAccessibleDescription(frase);
  await conferirFraseVisivelNaTela(dialogo, frase);
  const elemento = await localizarFraseDescrita(fechar, dialogo, frase);
  await conferirCaixas(dialogo, elemento);
  await conferirLarguraDoPainel(dialogo);
}
