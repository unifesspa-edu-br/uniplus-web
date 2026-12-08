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

/** A rolagem é suave: a tecla seguinte só vale depois que a posição para de mudar. */
async function apertarSeta(
  page: Page,
  caixa: Locator,
  tecla: 'ArrowUp' | 'ArrowDown',
): Promise<number> {
  await page.keyboard.press(tecla);
  let anterior = -1;
  await expect
    .poll(async () => {
      const atual = await posicao(caixa);
      const parou = atual === anterior;
      anterior = atual;
      return parou;
    })
    .toBe(true);
  return anterior;
}

async function chegarAoTopo(page: Page, corpo: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 200 && (await posicao(corpo)) > 1; tentativa++) {
    await apertarSeta(page, corpo, 'ArrowUp');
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

async function chegarAoFim(page: Page, corpo: Locator, trechos: Locator[]): Promise<void> {
  const fim = await corpo.evaluate((elemento) => elemento.scrollHeight - elemento.clientHeight);
  const vistos = new Set<number>();
  let intermediarios = 0;
  await anotarVisiveis(trechos, vistos);
  // Com a caixa no fim, a seta seguinte rola o que a contém e mostra o que ela ainda cortava.
  const falta = async () => vistos.size < trechos.length || (await posicao(corpo)) < fim - 1;
  for (let tentativa = 0; tentativa < 200 && (await falta()); tentativa++) {
    const atual = await apertarSeta(page, corpo, 'ArrowDown');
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
  await voltarDaCaixaDeMarcacao(page, corpo, texto);
}

async function avancarAteFoco(
  page: Page,
  alvo: Locator,
  tecla: 'Tab' | 'Shift+Tab',
): Promise<void> {
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    await page.keyboard.press(tecla);
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) break;
  }
  await expect(alvo).toBeFocused();
}

async function voltarDaCaixaDeMarcacao(page: Page, corpo: Locator, texto: Locator): Promise<void> {
  await avancarAteFoco(page, corpo.getByRole('checkbox'), 'Tab');
  await avancarAteFoco(page, texto, 'Shift+Tab');
  await chegarAoTopo(page, texto);
  await chegarAoFim(
    page,
    texto,
    TRECHOS_DO_TERMO.map((trecho) => texto.getByText(trecho)),
  );
  expect(await trechoVisivel(texto.getByText(TRECHOS_DO_TERMO[2]))).toBe(true);
}

async function conferirLeitura(page: Page, corpo: Locator, navegador: string): Promise<void> {
  const copiar = corpo.getByRole('button', { name: 'Copiar código do texto do termo' });
  // O Firefox para antes na própria caixa que rola; o Chromium vai direto ao controle.
  if (navegador === 'firefox') await page.keyboard.press('Tab');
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

async function conferirConformeLargura(
  page: Page,
  corpo: Locator,
  { projeto, navegador }: { projeto: string; navegador: string },
): Promise<void> {
  const rola = await corpo.evaluate((elemento) => elemento.scrollHeight > elemento.clientHeight);
  if (projeto === 'aceite-do-termo-1920') {
    expect(rola).toBe(false);
    return;
  }
  expect(rola).toBe(true);
  await conferirLeitura(page, corpo, navegador);
}

test('permite ler todo o corpo com as setas', async ({ page, browserName }, info) => {
  test.setTimeout(120_000);
  await simularAceiteDoTermo(page);
  await entrar(page);
  const corpo = janela(page).locator('.uni-dialog__body');
  await expect(corpo).toBeVisible();
  await conferirConformeLargura(page, corpo, {
    projeto: info.project.name,
    navegador: browserName,
  });
});
