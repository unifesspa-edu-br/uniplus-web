import { expect, test } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { mockarCatalogos } from '../support/api-da-unidade-da-fase';
import { TIPOS_DE_ATO } from '../fixtures/cenario-da-unidade-da-fase';
import { CORS_HEADERS, mockarProcesso, prepararARevisao } from '../support/api-da-revisao';
import { abrirGruposDoResumo, grupoDoResumo } from '../support/arquivo-da-retificacao';
import { responder } from '../support/responder';

const identificacao = { nome: 'Seleção de exemplo', identificadorLegivel: 'selecao-exemplo' };
const banca = { chave: 'banca-documental', tipoBancaCodigo: 'ANALISE' };
const etapa = { chave: 'documental', nome: 'Documental', faseChave: 'analise', bancas: [banca] };
const publicado = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  versao: 3,
  identificacao,
  cronograma: {
    fases: [{ chave: 'analise', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
  },
  etapas: [etapa],
};
const bancaAlterada = {
  ...banca,
  bancaQueJulgaORecurso: 'OUTRA_BANCA_DA_ANALISE',
  criterioDeAtribuicaoDoRecurso: 'QUEM_AVALIOU',
  presidenciaPodeRedesignarAnalise: true,
  presidenciaPodeRedesignarRecurso: false,
};
const bancaIncluida = {
  chave: 'banca-entrevista',
  tipoBancaCodigo: 'ANALISE',
  bancaQueJulgaORecurso: 'PROPRIA_BANCA',
  criterioDeAtribuicaoDoRecurso: 'SOMENTE_OUTRO_AVALIADOR',
  presidenciaPodeRedesignarAnalise: false,
  presidenciaPodeRedesignarRecurso: true,
};
const arquivo = {
  formato: publicado.formato,
  versaoFormato: publicado.versaoFormato,
  identificacao: { ...identificacao, tipoDeAtoDeReferenciaDaAnalise: 'PORTARIA' },
  cronograma: publicado.cronograma,
  etapas: [
    { ...etapa, bancas: [bancaAlterada] },
    { chave: 'entrevista', nome: 'Entrevista', faseChave: 'analise', bancas: [bancaIncluida] },
    {
      chave: 'triagem',
      nome: 'Triagem',
      faseChave: 'analise',
      bancas: [
        {
          chave: 'banca-triagem',
          tipoBancaCodigo: 'ANALISE',
          presidenciaPodeRedesignarAnalise: false,
        },
      ],
    },
  ],
};
const cabecalhos = {
  ...CORS_HEADERS,
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'ETag',
  ETag: '"v3"',
};

test('mostra os campos das bancas e o tipo de ato da configuração carregada', async ({
  page,
}, info) => {
  await prepararARevisao(page, info.project.name);
  await mockarCatalogos(page);
  await mockarProcesso(page, { status: 'publicado' });
  const base = `/api/selecao/processos-seletivos/${PROCESSO_ID}`;
  await responder(page, new RegExp(`${base}/configuracao(?:\\?.*)?$`), publicado, cabecalhos);
  await responder(
    page,
    new RegExp(`${base}/andamento-fases(?:\\?.*)?$`),
    { numeroDaVersao: 3, fases: [] },
    cabecalhos,
  );
  await responder(
    page,
    new RegExp(`${base}/retificacoes/analise$`),
    {
      partesAlteradas: [{ nome: 'Identificação', ponteiro: '/identificacao' }],
      errors: [],
    },
    cabecalhos,
  );
  await responder(
    page,
    /\/api\/publicacoes\/tipos-ato(?:\?.*)?$/,
    [{ ...TIPOS_DE_ATO[0], codigo: 'PORTARIA', nome: 'Portaria fictícia' }],
    cabecalhos,
  );
  await responder(page, /\/api\/configuracao\/tipos-banca(?:\?.*)?$/, [], cabecalhos);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/retificacao`);
  const botao = page.getByRole('button', { name: 'Escolher arquivo que substitui tudo' });
  await expect(botao).toBeEnabled();
  await botao.focus();
  await expect(botao).toBeFocused();
  const escolha = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  const seletor = await escolha;
  const conferencia = page.waitForRequest(
    (pedido) =>
      pedido.method() === 'POST' &&
      new URL(pedido.url()).pathname.endsWith('/retificacoes/analise'),
  );
  await seletor.setFiles({
    name: 'configuracao-ficticia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(arquivo)),
  });
  await expect(
    page.getByRole('heading', { name: 'A configuração do arquivo está em uso' }),
  ).toBeFocused();
  const pedido = await conferencia;
  expect(pedido.postDataJSON()).toMatchObject({ configuracao: arquivo });
  await expect(page.locator('sel-conferencia-do-arquivo')).toContainText(
    'A configuração do arquivo foi conferida e não tem recusas.',
  );

  // O primeiro é o da tela; a janela de confirmação, fechada, repete o mesmo resumo depois.
  const alteradas = page.locator('sel-resumo-das-bancas-alteradas').first();
  await expect(alteradas.getByText('Bancas e recurso alterados')).toBeVisible();
  const documental = alteradas.getByRole('listitem').filter({ hasText: 'etapa Documental' });
  await expect(documental).toContainText(
    'quem recebe o recurso dentro da banca de não declarado para quem avaliou',
  );
  await expect(documental).toContainText(
    'a presidência pode redesignar a análise de não declarado para sim',
  );
  await expect(documental).toContainText(
    'a presidência pode redesignar o recurso de não declarado para não',
  );
  await expect(documental).toContainText(
    'qual banca julga o recurso de não declarado para outra banca de avaliação da mesma análise',
  );

  const resumo = page.locator('sel-carregar-configuracao-preparada sel-resumo-do-arquivo');
  await expect(resumo.getByText('Bancas', { exact: true })).toBeVisible();
  await abrirGruposDoResumo(resumo);
  const incluida = grupoDoResumo(resumo, 'Bancas')
    .getByRole('listitem')
    .filter({ hasText: 'etapa Entrevista' });
  await expect(incluida).toContainText('Quem recebe o recurso dentro da banca: só outro avaliador');
  await expect(incluida).toContainText('a presidência pode redesignar a análise: não');
  await expect(incluida).toContainText('a presidência pode redesignar o recurso: sim');
  await expect(incluida).toContainText('qual banca julga o recurso: a própria banca que avaliou');
  const triagem = grupoDoResumo(resumo, 'Bancas')
    .getByRole('listitem')
    .filter({ hasText: 'etapa Triagem' });
  await expect(triagem).toContainText('A presidência pode redesignar a análise: não');
  await expect(triagem).not.toContainText('não declarado');
  await expect(triagem).not.toContainText('quem recebe o recurso dentro da banca');
  await expect(triagem).not.toContainText('a presidência pode redesignar o recurso');
  await expect(triagem).not.toContainText('qual banca julga o recurso');
  const identificacaoNoResumo = grupoDoResumo(resumo, 'Outras partes da configuração')
    .getByRole('listitem')
    .filter({ hasText: 'Identificação' });
  await expect(identificacaoNoResumo).toContainText(
    'tipo de ato de referência da análise de não declarado para Portaria fictícia',
  );

  await page.setViewportSize({ width: 320, height: 720 });
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await assertReflowContract(page);
});
