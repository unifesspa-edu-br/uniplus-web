import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow } from '@uniplus/shared-e2e';
import { conferirCardSemCorteHorizontal } from '../support/conferencias-dos-cartoes';
import { elementosAlemDaJanela } from '../support/elementos-alem-da-janela';
import {
  comAcervoDeArquivos,
  modeloSomentePdf,
  modelos,
  simularModelosDeDocumentos,
  textoDeFalha,
  textoDeVazio,
  textoDoLinkDocx,
  textoDoLinkPdf,
} from '../support/modelos-de-documentos-simulados';
import { abrirNavegacao } from '../support/topo-do-portal';

async function abrir(page: Page, status: number, resposta: unknown): Promise<void> {
  await simularModelosDeDocumentos(page, status, resposta);
  await page.goto('/processos');
  const navegacao = await abrirNavegacao(page);
  await navegacao.getByRole('link', { name: 'Modelos de documentos' }).click();
  // Os editais também têm o botão «Cards»: só se segue com a tela de modelos já no lugar deles.
  await expect(
    page.getByRole('heading', { level: 1, name: 'Modelos de documentos' }),
  ).toBeVisible();
}

async function conferirDownload(
  page: Page,
  link: Locator,
  endereco: string,
  acionar: () => Promise<void>,
) {
  const nome = new URL(endereco).pathname.slice(1);
  await expect(link).toHaveAttribute('href', endereco);
  await expect(link).not.toHaveAttribute('target');
  const paginas = page.context().pages().length;
  const download = page.waitForEvent('download');
  await acionar();
  const arquivo = await download;
  expect(arquivo.url()).toBe(endereco);
  expect(arquivo.suggestedFilename()).toBe(nome);
  expect(page.context().pages()).toHaveLength(paginas);
}

async function caixaVisivel(elemento: Locator) {
  const caixa = await elemento.boundingBox();
  expect(caixa).not.toBeNull();
  if (!caixa) throw new Error('Elemento sem caixa visível');
  return caixa;
}

/** O botão marcado é o sinal de que a lista já está no modo escolhido. */
async function escolherModo(page: Page, modo: 'Lista' | 'Cards'): Promise<void> {
  const botao = page.getByRole('button', { name: modo, exact: true });
  await botao.click();
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
}

/** Roda no navegador e lê todas as caixas de uma vez, no mesmo leiaute. */
function lerCaixasDosArquivos(lista: Element) {
  const caixa = (elemento: Element) => elemento.getBoundingClientRect().toJSON() as DOMRect;
  const arquivos = [...lista.querySelectorAll('.cartao-com-arquivos__arquivo')];
  return {
    lista: caixa(lista),
    caixas: arquivos.map((arquivo) => ({
      botao: caixa(arquivo.querySelector('a') as Element),
      tamanho: caixa(arquivo.querySelector('.cartao-com-arquivos__tamanho') as Element),
    })),
  };
}

async function medirArquivosDoCartao(page: Page, largura: number, modo?: 'Lista' | 'Cards') {
  await page.setViewportSize({ width: largura, height: 720 });
  await abrir(page, 200, modelos);
  if (modo) await escolherModo(page, modo);
  const cartao = page.getByRole('article');
  const arquivos = cartao.locator('.cartao-com-arquivos__arquivo');
  await expect(arquivos).toHaveCount(2);
  for (const arquivo of await arquivos.all()) {
    await expect(arquivo.getByRole('link')).toBeVisible();
    await expect(arquivo.locator('.cartao-com-arquivos__tamanho')).toBeVisible();
  }
  return cartao.locator('.cartao-com-arquivos__lista').evaluate(lerCaixasDosArquivos);
}

test('consulta modelos sem login e baixa cada arquivo', async ({ page }) => {
  await comAcervoDeArquivos(async (enderecoDoAcervo) => {
    const arquivos = modelos[0].arquivos.map((arquivo) => ({
      ...arquivo,
      endereco: `${enderecoDoAcervo}/${new URL(arquivo.endereco).pathname.slice(1)}`,
    }));
    await abrir(page, 200, [{ ...modelos[0], arquivos }]);
    const cartao = page.getByRole('article').filter({ hasText: 'Declaração de renda familiar' });
    await expect(
      cartao.getByRole('heading', { name: 'Declaração de renda familiar' }),
    ).toBeVisible();
    await expect(cartao.getByText('Modelo para preencher.')).toBeVisible();
    await expect(cartao.getByText('Comprovante de renda')).toBeVisible();
    const links = cartao.getByRole('link');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAccessibleName(textoDoLinkDocx);
    await expect(links.nth(1)).toHaveAccessibleName(textoDoLinkPdf);
    await expect(links.nth(0)).toHaveAccessibleDescription('45 KB');
    await expect(links.nth(1)).toHaveAccessibleDescription('120 KB');
    let downloads = 0;
    page.on('download', () => downloads++);
    await conferirDownload(page, links.nth(0), `${enderecoDoAcervo}/declaracao.docx`, () =>
      links.nth(0).press('Enter'),
    );
    expect(downloads).toBe(1);
    await conferirDownload(page, links.nth(1), `${enderecoDoAcervo}/declaracao.pdf`, () =>
      links.nth(1).click(),
    );
    expect(downloads).toBe(2);
  });
});

test('mostra um único arquivo e tamanho menor que um KB', async ({ page }) => {
  await abrir(page, 200, [modeloSomentePdf]);
  const links = page.getByRole('article').getByRole('link');
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAccessibleName('Baixar PDF — Termo de matrícula');
  await expect(links.first()).toHaveAccessibleDescription('0,8 KB');
  await expect(page.getByText('0,8 KB')).toBeVisible();
});

test('filtra por nome e tipo sem consultar novamente e devolve o foco', async ({ page }) => {
  let consultas = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/configuracao/modelos-documento')) consultas++;
  });
  await abrir(page, 200, [...modelos, modeloSomentePdf]);
  const busca = page.getByRole('searchbox', { name: 'Buscar por nome ou tipo' });
  const contagem = page.getByRole('status').filter({ hasText: 'modelo encontrado' });
  await busca.fill('declaracao');
  await expect(busca).toBeFocused();
  await expect(contagem).toHaveText('1 modelo encontrado');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Declaração de renda familiar' })).toBeVisible();
  await busca.fill('comprovante de matricula');
  await expect(busca).toBeFocused();
  await expect(contagem).toHaveText('1 modelo encontrado');
  await expect(page.getByRole('heading', { name: 'Termo de matrícula' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar busca' }).click();
  await expect(busca).toBeFocused();
  await expect(busca).toBeEmpty();
  await expect(page.getByRole('article')).toHaveCount(2);
  expect(consultas).toBe(1);
});

test('permite limpar uma busca sem resultado', async ({ page }) => {
  await abrir(page, 200, modelos);
  const busca = page.getByRole('searchbox', { name: 'Buscar por nome ou tipo' });
  await busca.fill('inexistente');
  await expect(page.getByRole('heading', { name: 'Nenhum modelo encontrado' })).toBeVisible();
  const limpar = page.getByRole('button', { name: 'Limpar busca' });
  await expect(limpar).toHaveCount(1);
  await limpar.click();
  await expect(busca).toBeFocused();
  await expect(page.getByRole('article')).toHaveCount(1);
});

test('mantém os textos, botões e tamanhos dentro do cartão a 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const nome = 'Documentação'.repeat(12);
  const descricao = 'Descrição'.repeat(20);
  const tipoDeDocumento = 'Comprovante'.repeat(20);
  await abrir(page, 200, [{ ...modelos[0], nome, descricao, tipoDeDocumento }]);
  const cartao = page.getByRole('article');
  await expect(cartao.getByRole('heading', { name: nome })).toBeVisible();
  await expect(cartao.getByText(descricao)).toBeVisible();
  await expect(cartao.getByText(tipoDeDocumento)).toBeVisible();
  const partes = 'h2, .card__desc, .tag, a, .cartao-com-arquivos__tamanho';
  await expect(cartao.locator(partes)).toHaveCount(7);
  await conferirCardSemCorteHorizontal(page, cartao, partes);
  const caixaDoCartao = await caixaVisivel(cartao);
  const elementos = cartao.locator(partes);
  for (const elemento of await elementos.all()) {
    const nomeDaParte = await elemento.evaluate(
      (parte) =>
        `${parte.tagName.toLowerCase()}.${parte.className}: ${(parte.textContent ?? '').trim().slice(0, 80)}`,
    );
    const caixaDaParte = await caixaVisivel(elemento);
    expect(caixaDaParte.x, `${nomeDaParte} saiu pela esquerda do cartão`).toBeGreaterThanOrEqual(
      caixaDoCartao.x - 1,
    );
    expect(
      caixaDaParte.x + caixaDaParte.width,
      `${nomeDaParte} saiu pela direita do cartão`,
    ).toBeLessThanOrEqual(caixaDoCartao.x + caixaDoCartao.width + 1);
  }
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toEqual([]);
});

for (const { caso, largura, modo } of [
  { caso: '320 px', largura: 320 },
  { caso: '767 px', largura: 767 },
  { caso: '767 px em Cards', largura: 767, modo: 'Cards' as const },
]) {
  test(`empilha o tamanho abaixo do botão em ${caso}`, async ({ page }) => {
    const { lista, caixas } = await medirArquivosDoCartao(page, largura, modo);
    for (const { botao, tamanho } of caixas) {
      expect(Math.abs(botao.x - lista.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(botao.width - lista.width)).toBeLessThanOrEqual(2);
      expect(tamanho.y).toBeGreaterThanOrEqual(botao.y + botao.height - 1);
      expect(
        Math.abs(tamanho.x + tamanho.width / 2 - (botao.x + botao.width / 2)),
      ).toBeLessThanOrEqual(2);
    }
  });
}

const larguraEModo = [768, 1366].flatMap((largura) =>
  (['Lista', 'Cards'] as const).map((modo) => ({ largura, modo })),
);

for (const { largura, modo } of larguraEModo) {
  test(`mantém o tamanho ao lado do botão em ${modo} a ${largura} px`, async ({ page }) => {
    const { lista, caixas } = await medirArquivosDoCartao(page, largura, modo);
    for (const { botao, tamanho } of caixas) {
      expect(botao.width).toBeLessThan(lista.width - 2);
      expect(tamanho.x).toBeGreaterThanOrEqual(botao.x + botao.width - 1);
      expect(tamanho.y + tamanho.height).toBeGreaterThan(botao.y);
      expect(tamanho.y).toBeLessThan(botao.y + botao.height);
    }
  });
}

test('põe os modelos lado a lado em Cards a 768 px', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 720 });
  await abrir(page, 200, [...modelos, modeloSomentePdf]);
  await escolherModo(page, 'Cards');
  const artigos = page.getByRole('article');
  await expect(artigos).toHaveCount(2);
  const [primeiro, segundo] = await artigos.evaluateAll((elementos) =>
    elementos.map((elemento) => elemento.getBoundingClientRect().toJSON() as DOMRect),
  );
  expect(Math.abs(segundo.y - primeiro.y)).toBeLessThanOrEqual(2);
  expect(segundo.x).toBeGreaterThanOrEqual(primeiro.x + primeiro.width);
});

test('informa quando não há modelos', async ({ page }) => {
  await abrir(page, 200, []);
  await expect(page.getByText(textoDeVazio)).toBeVisible();
});

test('orienta uma nova tentativa quando a leitura falha', async ({ page }) => {
  await abrir(page, 503, { title: 'detalhe técnico' });
  await expect(page.getByText('Não foi possível carregar os modelos de documentos')).toBeVisible();
  await expect(page.getByText(textoDeFalha)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect(page.getByText('detalhe técnico')).toHaveCount(0);
});
