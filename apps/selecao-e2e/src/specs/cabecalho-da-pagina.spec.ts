import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * Cabeçalho padrão das páginas (`ui-page-header`) medido no navegador com a folha de estilo real
 * do design system, sem aplicação, login nem API.
 */

const RAIZ = path.resolve(__dirname, '../../../..');
/** Endereço fictício servido pelo próprio teste: o navegador pode não enxergar o disco. */
const ORIGEM = 'http://cabecalho.teste';
const FOLHAS = [
  'libs/shared-ui/src/styles/uniplus-ds.css',
  'apps/configuracao/src/styles/pagina.css',
]
  .map((folha) => `<link rel="stylesheet" href="/${folha}">`)
  .join('');

const LARGURAS = [320, 375, 599, 600, 768, 900, 950, 1000, 1100, 1366, 1920];
/** A largura que o título conserva sempre que a área a comporta. */
const LARGURA_MINIMA_DO_TITULO = 320;

const TEMAS = ['light', 'dark', 'contrast'];

const TITULO_CURTO = 'Processo Seletivo de teste';
const TITULO_LONGO = 'Processo Seletivo de Acompanhamento Institucional das Unidades';
const VOLTAR = 'Voltar ao painel';
const PUBLICACOES = 'Publicações';
const TENTAR = 'Não foi possível confirmar o acesso às notas do ENEM. Tentar de novo';
const EXPORTAR = 'Exportar a relação completa das inscrições homologadas';

interface Cenario {
  readonly titulo: string;
  readonly botoes: readonly string[];
  /** A classe do elemento que envolve o cabeçalho ou a variante dele. */
  readonly variante?: 'documento' | 'page-header--form';
  /** As telas que envolvem os botões num só elemento projetado. */
  readonly botoesAgrupados?: boolean;
}

function marcacao({ titulo, botoes, variante, botoesAgrupados }: Cenario): string {
  const lista = botoes
    .map((texto) => `<button type="button" class="btn btn--secondary">${texto}</button>`)
    .join('');
  const acoes = botoesAgrupados ? `<div class="acoes">${lista}</div>` : lista;
  const forma = variante === 'page-header--form' ? ` ${variante}` : '';
  return `<div id="tela" class="${variante === 'documento' ? variante : ''}">
    <div class="page-header${forma}">
      <div class="page-header__content"><h1 class="page-header__title" tabindex="-1">${titulo}</h1></div>
      <div class="page-header__actions">${acoes}</div>
    </div></div>`;
}

async function abrir(page: Page, cenario: Cenario): Promise<void> {
  // O título herda a quebra em qualquer letra, como na tela do acompanhamento do processo.
  const documento = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${FOLHAS}
    <style>#tela{display:flex;flex-direction:column;overflow-wrap:anywhere}
    .acoes{display:flex;flex-wrap:wrap;gap:12px}</style></head><body>${marcacao(cenario)}</body></html>`;
  await page.route(`${ORIGEM}/**`, (route) => {
    const caminho = new URL(route.request().url()).pathname;
    return caminho === '/cabecalho.html'
      ? route.fulfill({ contentType: 'text/html', body: documento })
      : route.fulfill({ path: path.join(RAIZ, caminho) });
  });
  await page.goto(`${ORIGEM}/cabecalho.html`);
}

/** As caixas do cabeçalho na largura atual. */
function medir(page: Page) {
  return page.evaluate(() => {
    const caixa = (elemento: Element) => elemento.getBoundingClientRect();
    const um = (seletor: string) => document.querySelector(seletor) as HTMLElement;
    const titulo = um('.page-header__title');
    const texto = titulo.firstChild as Text;
    const palavrasPartidas = [...texto.data.matchAll(/\S+/g)].filter((palavra) => {
      const trecho = document.createRange();
      trecho.setStart(texto, palavra.index);
      trecho.setEnd(texto, palavra.index + palavra[0].length);
      return trecho.getClientRects().length > 1;
    });
    const botoes = [...document.querySelectorAll<HTMLElement>('.page-header__actions .btn')];
    return {
      area: caixa(um('.page-header')),
      conteudo: caixa(um('.page-header__content')),
      titulo: caixa(titulo),
      acoes: caixa(um('.page-header__actions')),
      botoes: botoes.map((botao) => caixa(botao)),
      tituloCortado: titulo.scrollWidth > titulo.clientWidth,
      botaoCortado: botoes.some((botao) => botao.scrollWidth > botao.clientWidth),
      rolaNaHorizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      palavrasPartidas: palavrasPartidas.map((palavra) => palavra[0]),
    };
  });
}

type Medidas = Awaited<ReturnType<typeof medir>>;

/** O que a medida de uma largura tem de errado; vazio quando o cabeçalho está certo. */
function problemas(medidas: Medidas, largura: number): string[] {
  const { area, titulo, botoes } = medidas;
  const foraDaArea = botoes.some(
    (botao) => botao.left < area.left - 0.5 || botao.right > area.right + 0.5,
  );
  const conferencias: readonly (readonly [boolean, string])[] = [
    [
      titulo.width < Math.min(area.width, LARGURA_MINIMA_DO_TITULO) - 1,
      `título com ${titulo.width}`,
    ],
    [medidas.tituloCortado, 'título cortado'],
    [medidas.palavrasPartidas.length > 0, `partidas: ${medidas.palavrasPartidas.join(', ')}`],
    [foraDaArea, 'botão fora da área'],
    [medidas.botaoCortado, 'botão cortado'],
    [medidas.rolaNaHorizontal, 'rolagem horizontal'],
  ];
  return conferencias.filter(([falhou]) => falhou).map(([, nome]) => `${largura} px: ${nome}`);
}

async function problemasEmCadaLargura(page: Page): Promise<string[]> {
  const achados: string[] = [];
  for (const tema of TEMAS) {
    await page.evaluate((valor) => (document.documentElement.dataset['theme'] = valor), tema);
    for (const largura of LARGURAS) {
      await page.setViewportSize({ width: largura, height: 800 });
      achados.push(...problemas(await medir(page), largura).map((achado) => `${tema}, ${achado}`));
    }
  }
  return achados;
}

const CENARIOS_COM_BOTOES_LARGOS: readonly (readonly [string, Cenario])[] = [
  [
    'três botões agrupados, como no acompanhamento',
    { titulo: TITULO_CURTO, botoes: [VOLTAR, PUBLICACOES, TENTAR], botoesAgrupados: true },
  ],
  ['título longo e dois botões largos', { titulo: TITULO_LONGO, botoes: [TENTAR, EXPORTAR] }],
];

for (const [nome, cenario] of CENARIOS_COM_BOTOES_LARGOS) {
  test(`o título conserva a largura com ${nome}`, async ({ page }) => {
    await abrir(page, cenario);

    expect(await problemasEmCadaLargura(page)).toEqual([]);
  });
}

test('os botões que não cabem ao lado do título descem para a linha de baixo', async ({ page }) => {
  await abrir(page, { titulo: TITULO_CURTO, botoes: [TENTAR, EXPORTAR] });
  await page.setViewportSize({ width: 900, height: 800 });

  const { acoes, conteudo } = await medir(page);

  expect(acoes.top).toBeGreaterThanOrEqual(conteudo.bottom);
});

test('o botão curto continua na linha do título, encostado à direita', async ({ page }) => {
  await abrir(page, { titulo: TITULO_CURTO, botoes: [PUBLICACOES] });

  for (const largura of [768, 1100, 1920]) {
    await page.setViewportSize({ width: largura, height: 800 });
    const { area, acoes, conteudo } = await medir(page);
    expect.soft(acoes.top, `mesma linha em ${largura} px`).toBeLessThan(conteudo.bottom);
    expect.soft(Math.abs(area.right - acoes.right), `à direita em ${largura} px`).toBeLessThan(1);
  }
});

for (const variante of ['documento', 'page-header--form'] as const) {
  test(`o cabeçalho em coluna (${variante}) não ganha altura`, async ({ page }) => {
    await abrir(page, { titulo: TITULO_CURTO, botoes: [PUBLICACOES], variante });
    await page.setViewportSize({ width: 1100, height: 800 });

    const { conteudo, titulo } = await medir(page);

    expect(conteudo.height).toBeCloseTo(titulo.height, 0);
  });
}

test('o teclado percorre os botões na ordem da tela', async ({ page }) => {
  await abrir(page, { titulo: TITULO_CURTO, botoes: [VOLTAR, PUBLICACOES, TENTAR] });
  await page.setViewportSize({ width: 900, height: 800 });

  for (const nome of [VOLTAR, PUBLICACOES, TENTAR]) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: nome })).toBeFocused();
  }
});
