import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA, type JsonDaApi } from '@uniplus/shared-e2e';
import type { AnaliseDaRetificacaoResponse } from '@uniplus/shared-data/selecao';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { mockarCatalogos } from '../support/api-da-unidade-da-fase';
import { TIPOS_DE_ATO } from '../fixtures/cenario-da-unidade-da-fase';
import { CORS_HEADERS, mockarProcesso, prepararARevisao } from '../support/api-da-revisao';
import { mockarEnvioDoEdital } from '../support/envio-do-edital';
import { confirmacao, preencherAto } from '../support/retificacao-na-tela';
import { responder } from '../support/responder';

/** O processo publicado sem identificador legível: o campo da tela é o lugar de «Identificação». */
const publicado = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  versao: 3,
  identificacao: { nome: 'Seleção de exemplo' },
  cronograma: {
    fases: [{ chave: 'analise', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
  },
};
const cabecalhos = {
  ...CORS_HEADERS,
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'ETag',
  ETag: '"v3"',
};
/**
 * A análise da API dá aos motivos de decisão o nome do cronograma; a tela corrige
 * pelo ponteiro e mostra «Motivos de decisão». Os códigos seguem a dimensão da API.
 */
const analise: JsonDaApi<AnaliseDaRetificacaoResponse> = {
  partesAlteradas: [
    { codigo: 'cronograma', nome: 'Cronograma', ponteiro: '/motivosDeDecisao' },
    { codigo: 'identificacao', nome: 'Identificação', ponteiro: '/identificacao' },
    {
      codigo: 'distribuicao_vagas',
      nome: 'Distribuição de vagas',
      ponteiro: '/distribuicaoVagas',
    },
  ],
  errors: [],
};
const tiposDeAto = [
  {
    ...TIPOS_DE_ATO[0],
    codigo: 'EDITAL_RETIFICACAO',
    nome: 'Edital de retificação',
    ehResultado: false,
    // A tela só oferece tipos que congelam a configuração; o catálogo comum não congela.
    congelaConfiguracao: true,
  },
];

const base = `/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const rotaDaAnalise = new RegExp(`${base}/retificacoes/analise$`);

/** A parte que não se altera na tela informa que só muda com a substituição por arquivo. */
const fraseSemLugar = (parte: string): string =>
  `${parte}: não se altera nesta tela. Para mudar, use “Substituir toda a configuração”, com um arquivo.`;

/**
 * Abre a retificação feita na própria tela e, pelo teclado, envia a análise até a
 * janela que lista as partes alteradas. O ato e o edital do envio vêm preenchidos.
 */
async function abrirJanelaDasPartesAlteradas(page: Page, nomeDoProject: string): Promise<void> {
  await prepararARevisao(page, nomeDoProject);
  await mockarCatalogos(page);
  await mockarProcesso(page, { status: 'publicado' });
  await responder(page, new RegExp(`${base}/configuracao(?:\\?.*)?$`), publicado, cabecalhos);
  await responder(
    page,
    new RegExp(`${base}/andamento-fases(?:\\?.*)?$`),
    { numeroDaVersao: 3, fases: [] },
    cabecalhos,
  );
  await responder(page, rotaDaAnalise, analise, cabecalhos);
  await responder(page, /\/api\/publicacoes\/tipos-ato(?:\?.*)?$/, tiposDeAto, cabecalhos);
  await responder(page, /\/api\/configuracao\/tipos-banca(?:\?.*)?$/, [], cabecalhos);
  await mockarEnvioDoEdital(page);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/retificacao`);
  await preencherAto(page);
  const enviar = page.getByRole('button', { name: 'Enviar retificação', exact: true });
  await expect(enviar).toBeEnabled();
  await enviar.focus();
  await expect(enviar).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(confirmacao(page)).toBeVisible();
}

test('«Motivos de decisão» fecha a janela e leva ao título «Bancas e recurso»', async ({
  page,
}, info) => {
  await abrirJanelaDasPartesAlteradas(page, info.project.name);
  const janela = confirmacao(page);
  const botao = janela.getByRole('button', { name: 'Motivos de decisão', exact: true });
  await expect(botao).toBeEnabled();
  await botao.focus();
  await expect(botao).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('sel-confirmacao-da-retificacao dialog[open]')).toHaveCount(0);
  await expect(page.locator('#retificacao-bancas-titulo')).toBeFocused();
});

test('«Identificação» leva ao campo do identificador e Shift+Tab volta a ele', async ({
  page,
}, info) => {
  await abrirJanelaDasPartesAlteradas(page, info.project.name);
  const janela = confirmacao(page);
  const botao = janela.getByRole('button', { name: 'Identificação', exact: true });
  await expect(botao).toBeEnabled();
  await botao.focus();
  await expect(botao).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('sel-confirmacao-da-retificacao dialog[open]')).toHaveCount(0);
  const campo = page.locator('#retificacao-identificador');
  await expect(campo).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(campo).not.toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(campo).toBeFocused();
});

test('«Distribuição de vagas» mostra a frase sem botão e passa no axe e no reflow de 320 px', async ({
  page,
}, info) => {
  await abrirJanelaDasPartesAlteradas(page, info.project.name);
  const janela = confirmacao(page);
  await expect(janela.getByText(fraseSemLugar('Distribuição de vagas'))).toBeVisible();
  await expect(
    janela.getByRole('button', { name: 'Distribuição de vagas', exact: true }),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 720 });
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await assertReflowContract(page);
});
