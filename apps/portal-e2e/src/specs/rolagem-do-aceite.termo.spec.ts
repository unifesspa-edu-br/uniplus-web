import { expect, test, type Locator, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { resetPasswords } from '../support/keycloak-login';
import { simularAceiteDoTermo } from '../support/aceite-do-termo-simulado';
import { entrar, janela } from '../support/passos-do-aceite-do-termo';

/** Meio e fim do texto do termo, que tem rolagem própria dentro do corpo. */
const TRECHOS_DO_TERMO = [
  'Mantenha os registros protegidos e comunique situações inesperadas.',
  'Siga as orientações institucionais para a guarda dos registros.',
  'A pessoa declara conhecer as responsabilidades aqui apresentadas.',
];

test.beforeAll(async () => {
  await resetPasswords([{ username: 'candidato', password: SENHA_DAS_PERSONAS }]);
});

async function posicao(corpo: Locator): Promise<number> {
  return corpo.evaluate((elemento) => elemento.scrollTop);
}

async function chegarAoTopo(page: Page, corpo: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 200 && (await posicao(corpo)) > 1; tentativa++) {
    const anterior = await posicao(corpo);
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => posicao(corpo)).toBeLessThan(anterior);
  }
  expect(await posicao(corpo)).toBeLessThanOrEqual(1);
}

/** Visível dentro de toda caixa com rolagem que o contém, e não apenas presente na página. */
async function trechoVisivel(trecho: Locator): Promise<boolean> {
  return trecho.evaluate((elemento) => {
    const { top, bottom } = elemento.getBoundingClientRect();
    return ['.uni-dialog__body', '.ui-versao-do-texto__texto'].every((seletor) => {
      const caixa = elemento.closest(seletor)?.getBoundingClientRect();
      return !caixa || (top >= caixa.top - 1 && bottom <= caixa.bottom + 1);
    });
  });
}

async function anotarVisiveis(trechos: Locator[], vistos: Set<number>): Promise<void> {
  for (const [indice, trecho] of trechos.entries()) {
    if (await trechoVisivel(trecho)) vistos.add(indice);
  }
}

async function avancar(page: Page, corpo: Locator): Promise<number> {
  const anterior = await posicao(corpo);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => posicao(corpo)).toBeGreaterThan(anterior);
  return posicao(corpo);
}

async function chegarAoFim(page: Page, corpo: Locator, trechos: Locator[]): Promise<void> {
  const fim = await corpo.evaluate((elemento) => elemento.scrollHeight - elemento.clientHeight);
  const vistos = new Set<number>();
  let intermediarios = 0;
  await anotarVisiveis(trechos, vistos);
  for (let tentativa = 0; tentativa < 200 && (await posicao(corpo)) < fim - 1; tentativa++) {
    const atual = await avancar(page, corpo);
    if (atual > 1 && atual < fim - 1) intermediarios++;
    await anotarVisiveis(trechos, vistos);
  }
  expect(intermediarios).toBeGreaterThan(1);
  expect([...vistos].sort()).toEqual([...trechos.keys()]);
  expect(Math.abs((await posicao(corpo)) - fim)).toBeLessThanOrEqual(1);
}

async function lerTextoDoTermo(page: Page, corpo: Locator): Promise<void> {
  const texto = corpo.getByRole('region', { name: /^Texto do termo/ });
  await page.keyboard.press('Tab');
  await expect(texto).toBeFocused();
  await chegarAoFim(
    page,
    texto,
    TRECHOS_DO_TERMO.map((trecho) => texto.getByText(trecho)),
  );
}

async function conferirLeitura(page: Page, corpo: Locator): Promise<void> {
  const copiar = corpo.getByRole('button', { name: 'Copiar código do texto do termo' });
  await page.keyboard.press('Tab');
  await expect(copiar).toBeFocused();
  await chegarAoTopo(page, corpo);
  await chegarAoFim(page, corpo, [
    corpo.getByText('Código de verificação do texto', { exact: true }),
    corpo.getByText(/^Li e aceito o termo/),
  ]);
  await expect(copiar).toBeFocused();
  await chegarAoTopo(page, corpo);
  await lerTextoDoTermo(page, corpo);
}

async function conferirConformeLargura(page: Page, corpo: Locator, projeto: string): Promise<void> {
  const rola = await corpo.evaluate((elemento) => elemento.scrollHeight > elemento.clientHeight);
  if (projeto === 'aceite-do-termo-1920') {
    expect(rola).toBe(false);
    return;
  }
  expect(rola).toBe(true);
  await conferirLeitura(page, corpo);
}

test('permite ler todo o corpo com as setas', async ({ page }, info) => {
  test.setTimeout(120_000);
  await simularAceiteDoTermo(page);
  await entrar(page);
  const corpo = janela(page).locator('.uni-dialog__body');
  await expect(corpo).toBeVisible();
  await conferirConformeLargura(page, corpo, info.project.name);
});
