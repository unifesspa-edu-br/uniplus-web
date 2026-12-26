import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA } from '@uniplus/shared-e2e';
import { abrirEditor, colarTexto } from '../support/demonstracao-do-editor';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
} from '../support/preferencia-de-acessibilidade';

const textoFormatado = '**forte** fora';
const mensagemDeItalico = 'Não foi possível aplicar o itálico: a seleção corta uma formatação.';
const mensagemDeLista =
  'Não foi possível dividir o item: apague ou desmarque o trecho selecionado e tente de novo.';
const mensagemDeLink =
  'Não foi possível criar o link: ele mudaria as palavras do texto. Selecione o trecho que deve virar link.';

function campoDoEditor(page: Page): Locator {
  return page.getByRole('textbox', { name: 'Texto do termo' });
}

function regiaoDeAvisos(page: Page): Locator {
  return page.locator('.editor-de-texto-formatado [aria-live="polite"]');
}

async function selecionarTrechoCortado(page: Page): Promise<void> {
  await colarTexto(page, textoFormatado);
  await page.keyboard.press('Home');
  for (let indice = 0; indice < 4; indice++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+End');
}

async function selecionarTrechoInvertido(page: Page): Promise<void> {
  const inicio = 4;
  await colarTexto(page, textoFormatado);
  await page.keyboard.press('End');
  for (let indice = textoFormatado.length; indice > inicio; indice--)
    await page.keyboard.press('Shift+ArrowLeft');
  await expect
    .poll(() => campoDoEditor(page).evaluate(obterSelecao))
    .toEqual([inicio, textoFormatado.length, 'backward']);
}

async function conferirAvisoDuradouro(aviso: Locator): Promise<void> {
  await expect(aviso).toBeVisible();
  const inicio = Date.now();
  let permaneceuVisivel = true;
  await expect
    .poll(
      async () => {
        permaneceuVisivel &&= await aviso.isVisible();
        return permaneceuVisivel && Date.now() - inicio >= 1000;
      },
      { timeout: 3000, intervals: [100] },
    )
    .toBe(true);
}

async function selecionarLinkCortado(page: Page): Promise<void> {
  await colarTexto(page, '[abc](https://x.org)');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  for (let indice = 0; indice < 6; indice++) await page.keyboard.press('Shift+ArrowRight');
}

async function recusarItalico(page: Page): Promise<void> {
  await page.keyboard.press('ControlOrMeta+I');
  await expect(regiaoDeAvisos(page).getByText(mensagemDeItalico, { exact: true })).toBeVisible();
}

async function conferirDescricao(campo: Locator, aviso: Locator): Promise<void> {
  await expect(aviso).toHaveAttribute('id', /\S+/);
  const identificador = await aviso.getAttribute('id');
  await expect
    .poll(() =>
      campo.evaluate((elemento) => elemento.getAttribute('aria-describedby')?.split(/\s+/)),
    )
    .toContain(identificador);
}

async function observarInsercoes(regiao: Locator): Promise<void> {
  await regiao.evaluate((elemento, mensagem) => {
    elemento.setAttribute('data-insercoes', '0');
    new MutationObserver((alteracoes) => {
      const insercoes = alteracoes.flatMap((alteracao) => Array.from(alteracao.addedNodes));
      const quantidade = insercoes.filter((no) => no.textContent?.includes(mensagem)).length;
      const anterior = Number(elemento.getAttribute('data-insercoes'));
      elemento.setAttribute('data-insercoes', String(anterior + quantidade));
    }).observe(elemento, { childList: true, subtree: true });
  }, mensagemDeItalico);
}

test('avisa sobre seleção que corta formatação sem mudar texto ou foco', async ({ page }) => {
  await abrirEditor(page);
  const regiao = regiaoDeAvisos(page);
  await expect(regiao).toHaveText('');
  await selecionarTrechoCortado(page);
  await recusarItalico(page);
  const campo = campoDoEditor(page);
  const aviso = regiao.getByText(mensagemDeItalico, { exact: true });
  await expect(campo).toHaveValue(textoFormatado);
  expect(await campo.evaluate((elemento) => document.activeElement === elemento)).toBe(true);
  await conferirDescricao(campo, aviso);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
});

test('anuncia novamente cada tentativa recusada', async ({ page }) => {
  await abrirEditor(page);
  await selecionarTrechoCortado(page);
  const regiao = regiaoDeAvisos(page);
  await observarInsercoes(regiao);
  await recusarItalico(page);
  await expect(regiao).toHaveAttribute('data-insercoes', '1');
  await recusarItalico(page);
  await expect(regiao).toHaveAttribute('data-insercoes', '2');
});

test('anuncia recusa pela barra com seleção invertida', async ({ page }) => {
  await abrirEditor(page);
  await selecionarTrechoInvertido(page);
  const regiao = regiaoDeAvisos(page);
  const botao = page.getByRole('button', { name: 'Itálico', exact: true });
  await observarInsercoes(regiao);
  await botao.click();
  await conferirAvisoDuradouro(regiao.getByText(mensagemDeItalico, { exact: true }));
  await expect(campoDoEditor(page)).toHaveValue(textoFormatado);
  await expect(regiao).toHaveAttribute('data-insercoes', '1');
  await botao.click();
  await expect(regiao).toHaveAttribute('data-insercoes', '2');
  await expect(regiao.getByText(mensagemDeItalico, { exact: true })).toBeVisible();
  await expect(campoDoEditor(page)).toHaveValue(textoFormatado);
});

async function focarItalicoPeloTeclado(page: Page): Promise<void> {
  await page.keyboard.press('Shift+Tab');
  for (let indice = 0; indice < 5; indice++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Itálico', exact: true })).toBeFocused();
}

for (const tecla of ['Enter', 'Space']) {
  test(`anuncia novamente a recusa ao usar ${tecla} na barra`, async ({ page }) => {
    await abrirEditor(page);
    await selecionarTrechoCortado(page);
    const regiao = regiaoDeAvisos(page);
    await observarInsercoes(regiao);
    await focarItalicoPeloTeclado(page);
    await page.keyboard.press(tecla);
    await expect(regiao).toHaveAttribute('data-insercoes', '1');
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Itálico', exact: true })).toBeFocused();
    await page.keyboard.press(tecla);
    await expect(regiao).toHaveAttribute('data-insercoes', '2');
  });
}

test('avisa ao tentar dividir um item com trecho selecionado', async ({ page }) => {
  await abrirEditor(page);
  await colarTexto(page, '- exemplo');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await expect(campoDoEditor(page)).toHaveValue('- exemplo');
  await expect(regiaoDeAvisos(page).getByText(mensagemDeLista, { exact: true })).toBeVisible();
});

test('mantém o diálogo aberto quando o link é recusado', async ({ page }) => {
  await abrirEditor(page);
  await colarTexto(page, '**word**');
  await page.keyboard.press('Home');
  for (let indice = 0; indice < 4; indice++) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('ControlOrMeta+K');
  const dialogo = page.getByRole('dialog', { name: 'Inserir link' });
  const endereco = dialogo.getByRole('textbox', { name: 'Endereço do link' });
  await expect(dialogo.getByRole('button', { name: 'Fechar' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(endereco).toBeFocused();
  await page.keyboard.type('https://example.org');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await conferirLinkRecusado(page, dialogo);
});

async function conferirLinkRecusado(page: Page, dialogo: Locator): Promise<void> {
  const aviso = dialogo.getByRole('alert');
  const texto = dialogo.getByRole('textbox', { name: 'Texto do link' });
  await expect(dialogo).toBeVisible();
  await expect(aviso).toHaveText(mensagemDeLink);
  await expect(texto).toHaveAttribute('aria-invalid', 'true');
  await conferirDescricao(texto, aviso);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(campoDoEditor(page)).toHaveValue('**word**');
  await conferirSelecaoDoLink(page, 0, 4, 'forward');
}

async function conferirSelecaoDoLink(
  page: Page,
  inicio: number,
  fim: number,
  direcao: string,
): Promise<void> {
  const campo = campoDoEditor(page);
  await expect(campo).toBeFocused();
  await expect.poll(() => campo.evaluate(obterSelecao)).toEqual([inicio, fim, direcao]);
}

function obterSelecao(elemento: HTMLTextAreaElement): (number | string)[] {
  return [elemento.selectionStart, elemento.selectionEnd, elemento.selectionDirection];
}

for (const modo of ['Cancelar', 'Fechar']) {
  test(`restaura foco e seleção ao fechar o link por ${modo}`, async ({ page }) => {
    await abrirEditor(page);
    await colarTexto(page, 'exemplo');
    await page.keyboard.press('End');
    for (let indice = 0; indice < 4; indice++) await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('ControlOrMeta+K');
    const dialogo = page.getByRole('dialog', { name: 'Inserir link' });
    await dialogo.getByRole('button', { name: modo, exact: true }).click();
    await expect(dialogo).toBeHidden();
    await conferirSelecaoDoLink(page, 3, 7, 'backward');
  });
}

function luminancia(cor: string): number {
  const canais =
    cor
      .match(/[\d.]+/g)
      ?.slice(0, 3)
      .map(Number) ?? [];
  const linear = canais.map((canal) => {
    const valor = canal / 255;
    return valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

async function coresDoAviso(aviso: Locator): Promise<string[]> {
  return aviso.evaluate((elemento) => {
    const cor = getComputedStyle(elemento).color;
    let atual: Element | null = elemento;
    while (atual) {
      const fundo = getComputedStyle(atual).backgroundColor;
      if (fundo !== 'transparent' && !/^rgba\([^)]*,\s*0\s*\)$/.test(fundo)) return [cor, fundo];
      atual = atual.parentElement;
    }
    throw new Error('Fundo da mensagem não encontrado');
  });
}

for (const tema of ['light', 'dark', 'contrast'] as const) {
  for (const largura of [320, 1280]) {
    test(`contraste do aviso no tema ${tema} em ${largura} px`, async ({ page }) => {
      const preferencia = { tema, fonte: 'default' } as const;
      await page.setViewportSize({ width: largura, height: 720 });
      await instalarPreferencia(page, preferencia);
      await abrirEditor(page);
      await conferirPreferenciaAplicada(page, preferencia);
      await selecionarLinkCortado(page);
      await recusarItalico(page);
      const cores = await coresDoAviso(regiaoDeAvisos(page).getByText(mensagemDeItalico));
      const valores = cores.map(luminancia).sort((primeiro, segundo) => primeiro - segundo);
      expect((valores[1] + 0.05) / (valores[0] + 0.05)).toBeGreaterThanOrEqual(4.5);
      expect((await runAxeWcagAA(page)).violations).toEqual([]);
    });
  }
}

test('aviso em tela estreita permanece até a próxima edição sem rolagem horizontal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await abrirEditor(page);
  await selecionarLinkCortado(page);
  await recusarItalico(page);
  // Só a rolagem: abrir o menu tiraria o foco do campo, e sair do campo apaga o aviso.
  expect(await horizontalOverflow(page)).toEqual([]);
  await expect(regiaoDeAvisos(page).getByText(mensagemDeItalico)).toBeVisible();
  await page.keyboard.type('a');
  await expect(regiaoDeAvisos(page).getByText(mensagemDeItalico)).toHaveCount(0);
});
