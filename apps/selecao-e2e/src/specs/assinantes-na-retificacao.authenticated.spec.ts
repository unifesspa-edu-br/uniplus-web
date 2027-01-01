import { expect, type Page, type Route, test } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { mockarCatalogos } from '../support/api-da-unidade-da-fase';
import { TIPOS_DE_ATO } from '../fixtures/cenario-da-unidade-da-fase';
import { CORS_HEADERS, mockarProcesso, prepararARevisao } from '../support/api-da-revisao';
import { confirmacao, preencherAto } from '../support/retificacao-na-tela';
import { responder, responderCom } from '../support/responder';

const identificacao = { nome: 'Seleção de exemplo', identificadorLegivel: 'selecao-exemplo' };
const publicado = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  versao: 3,
  identificacao,
  cronograma: {
    fases: [{ chave: 'analise', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
  },
};
/** O arquivo acrescenta uma fase à publicada: é a pessoa que só acrescenta partes. */
const arquivo = {
  formato: publicado.formato,
  versaoFormato: publicado.versaoFormato,
  identificacao,
  cronograma: {
    fases: [
      ...publicado.cronograma.fases,
      { chave: 'habilitacao', tipoFaseCodigo: 'HABILITACAO', noMesmoMomentoDaAnterior: false },
    ],
  },
};
const cabecalhos = {
  ...CORS_HEADERS,
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'ETag',
  ETag: '"v3"',
};

const CGA = { nome: 'Centro de Gestão Acadêmica', sigla: 'CGA' };
const umAssinante = (nome: string) => ({ posicao: 1, nome, unidade: CGA });
const fasePublicada = (antes: string, agora: string) => ({
  faseChave: 'analise',
  faseNome: 'Análise',
  antes: [umAssinante(antes)],
  agora: [umAssinante(agora)],
});
const faseAcrescentada = {
  faseChave: 'habilitacao',
  faseNome: 'Habilitação',
  antes: [],
  agora: [umAssinante('Isabella Teste')],
};
/** Fase incluída com nome sem espaços, de cerca de 60 caracteres, para a conferência em 320 px. */
const faseDeNomeLongo = {
  faseChave: 'etapadeavaliacao',
  faseNome: 'EtapadeAvaliacaoDeCurriculoParadeProvaSubjetivaEFinalidade',
  antes: [],
  agora: [],
};
const partesDoArquivo = [{ nome: 'Fases', ponteiro: '/cronograma/fases' }];
const umAviso = (mensagem: string) => [
  { codigo: 'fase_sem_assinantes', dimensao: 'assinantes', mensagem },
];
/** A análise do arquivo confere o arquivo; a do envio, o pedido com o ato. Cada uma tem o seu corpo. */
const analiseDaConferencia = {
  partesAlteradas: partesDoArquivo,
  errors: [],
  avisos: umAviso('Aviso da conferência do arquivo.'),
  assinantesDasFases: [
    fasePublicada('Betina Teste', 'Diogo Teste'),
    faseAcrescentada,
    faseDeNomeLongo,
  ],
};
const analiseDoEnvio = {
  partesAlteradas: partesDoArquivo,
  errors: [],
  avisos: umAviso('Aviso da análise do envio.'),
  assinantesDasFases: [fasePublicada('Marlene Teste', 'Sofia Teste'), faseAcrescentada],
};

const base = `/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const rotaDaAnalise = new RegExp(`${base}/retificacoes/analise$`);
const IDENTIFICADOR_DO_ENVIO = '01960000-0000-7000-0000-0000000009e1';
const URL_DO_ARMAZENAMENTO = '/armazenamento-ficticio/edital.pdf';
const rotaDoArmazenamento = /\/armazenamento-ficticio\/edital\.pdf$/;

/** O envio pré-assinado do edital: registro, PUT ao armazenamento e confirmação que sela o arquivo. */
async function mockarEnvioDoEdital(page: Page): Promise<void> {
  await page.route(new RegExp(`${base}/documentos-a-publicar$`), async (route: Route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      headers: cabecalhos,
      body: JSON.stringify({
        documentoAPublicarId: IDENTIFICADOR_DO_ENVIO,
        urlUpload: URL_DO_ARMAZENAMENTO,
        contentTypeExigido: 'application/pdf',
        expiraEm: new Date(Date.now() + 3_600_000).toISOString(),
      }),
    });
  });
  await page.route(rotaDoArmazenamento, async (route: Route) => {
    await route.fulfill({ status: 200, headers: { ETag: '"edital-ficticio"' }, body: '' });
  });
  await page.route(
    new RegExp(`${base}/documentos-a-publicar/.+/confirmacao$`),
    async (route: Route) => {
      if (route.request().method() !== 'POST') {
        await route.fallback();
        return;
      }
      await responderCom(
        route,
        {
          id: IDENTIFICADOR_DO_ENVIO,
          status: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
          mensagem: null,
        },
        cabecalhos,
      );
    },
  );
}

async function escolherOArquivo(page: Page): Promise<void> {
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/retificacao`);
  const botao = page.getByRole('button', { name: 'Escolher arquivo que substitui tudo' });
  await expect(botao).toBeEnabled();
  await botao.focus();
  await expect(botao).toBeFocused();
  const escolha = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  const seletor = await escolha;
  await seletor.setFiles({
    name: 'configuracao-ficticia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(arquivo)),
  });
  await expect(
    page.getByRole('heading', { name: 'A configuração do arquivo está em uso' }),
  ).toBeFocused();
}

test('mostra os assinantes e os avisos da análise na conferência do arquivo', async ({
  page,
}, info) => {
  await prepararARevisao(page, info.project.name);
  await mockarCatalogos(page);
  await mockarProcesso(page, { status: 'publicado' });
  await responder(page, new RegExp(`${base}/configuracao(?:\\?.*)?$`), publicado, cabecalhos);
  await responder(
    page,
    new RegExp(`${base}/andamento-fases(?:\\?.*)?$`),
    { numeroDaVersao: 3, fases: [] },
    cabecalhos,
  );
  await responder(page, rotaDaAnalise, analiseDaConferencia, cabecalhos);
  await responder(
    page,
    /\/api\/publicacoes\/tipos-ato(?:\?.*)?$/,
    [{ ...TIPOS_DE_ATO[0], codigo: 'PORTARIA', nome: 'Portaria fictícia' }],
    cabecalhos,
  );
  await responder(page, /\/api\/configuracao\/tipos-banca(?:\?.*)?$/, [], cabecalhos);
  await escolherOArquivo(page);
  const conferencia = page.locator('sel-conferencia-do-arquivo');
  await expect(conferencia.getByText('Partes que mudam na versão publicada: Fases.')).toBeVisible();
  await expect(conferencia.getByText('Aviso da conferência do arquivo.')).toBeVisible();
  await expect(conferencia.getByText('Análise', { exact: true })).toBeVisible();
  await expect(conferencia.getByText('Antes', { exact: true })).toBeVisible();
  await expect(
    conferencia.getByRole('list', { name: 'Assinantes de antes da fase Análise' }),
  ).toBeVisible();
  await expect(
    conferencia.getByText('Betina Teste — Centro de Gestão Acadêmica (CGA)'),
  ).toBeVisible();
  await expect(conferencia.getByText('Agora', { exact: true })).toBeVisible();
  await expect(
    conferencia.getByRole('list', { name: 'Assinantes de agora da fase Análise' }),
  ).toBeVisible();
  await expect(
    conferencia.getByText('Diogo Teste — Centro de Gestão Acadêmica (CGA)'),
  ).toBeVisible();
  await expect(conferencia.getByText('Habilitação', { exact: true })).toBeVisible();
  await expect(conferencia.getByText('Assinantes', { exact: true })).toBeVisible();
  await expect(
    conferencia.getByRole('list', { name: 'Assinantes da fase Habilitação' }),
  ).toBeVisible();
  await expect(
    conferencia.getByText('Isabella Teste — Centro de Gestão Acadêmica (CGA)'),
  ).toBeVisible();
  await expect(conferencia).not.toContainText('analise');
  await expect(conferencia).not.toContainText('fase_sem_assinantes');
  await page.setViewportSize({ width: 320, height: 720 });
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await assertReflowContract(page);
});

test('mostra os assinantes e os avisos da análise do envio na janela de confirmação', async ({
  page,
}, info) => {
  await prepararARevisao(page, info.project.name);
  await mockarCatalogos(page);
  await mockarProcesso(page, { status: 'publicado' });
  await responder(page, new RegExp(`${base}/configuracao(?:\\?.*)?$`), publicado, cabecalhos);
  await responder(
    page,
    new RegExp(`${base}/andamento-fases(?:\\?.*)?$`),
    { numeroDaVersao: 3, fases: [] },
    cabecalhos,
  );
  // A análise do arquivo não traz o ato; a do envio traz. Cada pedido recebe a sua análise.
  await page.route(rotaDaAnalise, async (route: Route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cabecalhos });
      return;
    }
    const pedido = route.request().postDataJSON() as { ato?: unknown } | null;
    await responderCom(route, pedido?.ato ? analiseDoEnvio : analiseDaConferencia, cabecalhos);
  });
  await responder(
    page,
    /\/api\/publicacoes\/tipos-ato(?:\?.*)?$/,
    [
      {
        ...TIPOS_DE_ATO[0],
        codigo: 'EDITAL_RETIFICACAO',
        nome: 'Edital de retificação',
        ehResultado: false,
        // A tela só oferece tipos que congelam a configuração; o catálogo comum não congela.
        congelaConfiguracao: true,
      },
    ],
    cabecalhos,
  );
  await responder(page, /\/api\/configuracao\/tipos-banca(?:\?.*)?$/, [], cabecalhos);
  await mockarEnvioDoEdital(page);
  await escolherOArquivo(page);
  await preencherAto(page);
  const enviar = page.getByRole('button', { name: 'Enviar retificação', exact: true });
  await expect(enviar).toBeEnabled();
  await enviar.focus();
  await page.keyboard.press('Enter');
  const janela = confirmacao(page);
  await expect(janela).toBeVisible();
  await expect(janela.getByText('Aviso da análise do envio.')).toHaveCount(1);
  await expect(janela.locator('#avisos-da-retificacao')).toContainText(
    'Aviso da análise do envio.',
  );
  await expect(janela).toHaveAttribute('aria-describedby', /avisos-da-retificacao/);
  await expect(janela.locator('#avisos-da-retificacao').getByRole('alert')).toHaveCount(0);
  await expect(janela.getByText('Análise', { exact: true })).toBeVisible();
  await expect(janela.getByText('Antes', { exact: true })).toBeVisible();
  await expect(
    janela.getByRole('list', { name: 'Assinantes de antes da fase Análise' }),
  ).toBeVisible();
  await expect(janela.getByText('Marlene Teste — Centro de Gestão Acadêmica (CGA)')).toBeVisible();
  await expect(janela.getByText('Agora', { exact: true })).toBeVisible();
  await expect(
    janela.getByRole('list', { name: 'Assinantes de agora da fase Análise' }),
  ).toBeVisible();
  await expect(janela.getByText('Sofia Teste — Centro de Gestão Acadêmica (CGA)')).toBeVisible();
  await expect(janela.getByText('Habilitação', { exact: true })).toBeVisible();
  await expect(janela.getByText('Assinantes', { exact: true })).toBeVisible();
  await expect(janela.getByRole('list', { name: 'Assinantes da fase Habilitação' })).toBeVisible();
  await expect(janela.getByText('Isabella Teste — Centro de Gestão Acadêmica (CGA)')).toBeVisible();
  // A janela usa a análise do envio: nem os nomes, nem o aviso da análise do arquivo.
  await expect(janela).not.toContainText('Betina Teste');
  await expect(janela).not.toContainText('Diogo Teste');
  await expect(janela).not.toContainText('Aviso da conferência do arquivo.');
  await expect(janela).not.toContainText('analise');
  await expect(janela).not.toContainText('fase_sem_assinantes');
  // O teclado entrou na janela: o foco ficou no botão de fechar.
  await expect(janela.getByRole('button', { name: 'Fechar' })).toBeFocused();
  await page.setViewportSize({ width: 320, height: 720 });
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await assertReflowContract(page);
});
