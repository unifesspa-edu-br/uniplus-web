import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import type { FormatoDeDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { previstosDoProcesso } from '../fixtures/publicacoes-da-fase';
import {
  ARQUIVOS_GERADOS,
  DOCUMENTO_PRONTO,
  DO_DOCUMENTO,
  abrirResultado,
  documentoPronto,
  responder,
  rotear,
} from '../support/api-do-resultado';
import { PublicacoesSimuladas } from '../support/api-das-publicacoes-da-fase';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { arquivoPdf, conferirArquivosVerificados } from '../support/envio-de-arquivos-na-tela';
import { MOTIVO, comAssinadosSimulados, pdfAssinado } from '../support/envio-dos-assinados';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const [PRIMEIRO, SEGUNDO] = ARQUIVOS_GERADOS;
const PREVISTOS = previstosDoProcesso(null);
const ITEM = PREVISTOS.fases[0].produtos[0];
const DOCUMENTO = '019fa500-0000-7000-8000-000000000003';
const ARQUIVOS = ['019fa500-0000-7000-8000-000000000011', '019fa500-0000-7000-8000-000000000012'];
const ASSINADOS = ['019fa500-0000-7000-8000-000000000021', '019fa500-0000-7000-8000-000000000022'];
const CAMINHO = `/api/selecao/processos-seletivos/${PROCESSO_ID}/produtos-previstos/${ITEM.id}`;
const MENSAGENS = ['Falta o assinado da primeira parte.', 'Confira a segunda parte.'];
const CODIGO = 'uniplus.selecao.documento_do_resultado.sem_arquivo_assinado';
const RECUSA = 'Falta um arquivo assinado para publicar.';
const PLANILHA = 'classificacao-ficticia.ods';

function assinadoConfirmado(indice: number) {
  return {
    id: ASSINADOS[indice],
    situacao: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
    motivoDaRecusa: null,
    mensagem: null,
    criadoEm: '2027-01-26T12:00:00Z',
    confirmadoEm: '2027-01-26T13:00:00Z',
  };
}

function documentoParaPublicar(confirmados: boolean) {
  const documento = documentoPronto();
  const arquivos = documento.arquivos.map((arquivo, indice) => ({
    ...arquivo,
    id: ARQUIVOS[indice],
    assinado: confirmados || indice === 1 ? assinadoConfirmado(indice) : null,
    assinadoConfirmado:
      confirmados || indice === 1
        ? { id: ASSINADOS[indice], confirmadoEm: '2027-01-26T13:00:00Z' }
        : null,
  }));
  return { ...documento, arquivos };
}

async function conferirAcessibilidade(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  expect((await medirTransbordo(page)).documento).toBeLessThanOrEqual(1);
}

async function enviarAssinado(page: Page, nome: string): Promise<void> {
  await page
    .getByLabel(`Arquivo assinado de ${nome}`, { exact: false })
    .setInputFiles(pdfAssinado('assinado-ficticio.pdf'));
  await page.getByRole('button', { name: `Enviar assinado de ${nome}` }).click();
}

async function prepararPublicacoes(page: Page, testInfo: TestInfo, confirmados: boolean) {
  const api = new PublicacoesSimuladas(['selecao:documentos-da-fase:publicar']);
  await api.instalar(page);
  await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  const item = { ...ITEM, decideClassificacao: true };
  const fases = [{ ...PREVISTOS.fases[0], produtos: [item] }];
  await simularConferencia(page, confirmados);
  await rotear(page, `${CAMINHO}/documentos-do-resultado/${DOCUMENTO}`, (rota) =>
    responder(rota, documentoParaPublicar(confirmados)),
  );
  await rotear(page, `/api/selecao/processos-seletivos/${PROCESSO_ID}/produtos-previstos`, (rota) =>
    responder(rota, { ...PREVISTOS, fases }),
  );
  return api;
}

async function simularConferencia(page: Page, confirmados: boolean): Promise<void> {
  const impedimentosDaPrimeiraPublicacao = confirmados
    ? []
    : MENSAGENS.map((mensagem, indice) => ({
        codigo: indice === 0 ? CODIGO : 'conferencia',
        mensagem,
      }));
  await rotear(page, `${CAMINHO}/impedimentos-da-publicacao`, (rota) =>
    responder(rota, { ...DOCUMENTO_PRONTO, impedimentosDaPrimeiraPublicacao }),
  );
}

async function abrirFormulario(page: Page): Promise<void> {
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/publicacoes`);
  const publicar = page.getByRole('button', { name: 'Publicar Resultado da inscrição' });
  await expect(publicar).toBeVisible();
  await tabularAte(page, publicar);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Confira antes de publicar' })).toBeVisible();
}

async function preencherPublicacao(page: Page): Promise<void> {
  await page.locator('#pub-data').fill('2027-01-26');
  await page.locator('#pub-principal').setInputFiles(arquivoPdf('documento-ficticio.pdf'));
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await marcarOpcao(page, page.locator('#pub-politica'));
}

async function solicitarPublicacao(page: Page): Promise<void> {
  const botao = page.locator('button[form="pub-form"]');
  await tabularAte(page, botao);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Publicar o documento?' })).toBeVisible();
}

async function confirmarPublicacao(page: Page): Promise<void> {
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?' });
  const confirmar = dialogo.getByRole('button', { name: 'Publicar', exact: true });
  await expect(dialogo.getByRole('button', { name: 'Fechar' })).toBeFocused();
  await expect(confirmar).toBeEnabled();
  await tabularAte(page, confirmar);
  await expect(confirmar).toBeFocused();
  await page.keyboard.press('Enter');
}

async function conferirPedido(api: PublicacoesSimuladas): Promise<void> {
  await expect.poll(() => api.pedidos.length).toBe(1);
  const arquivosAssinados = ARQUIVOS.map((arquivoId, indice) => ({
    arquivoId,
    assinadoId: ASSINADOS[indice],
  }));
  expect(api.pedidos[0]).toEqual(
    expect.objectContaining({
      documentoDoResultadoId: DOCUMENTO,
      arquivosAssinados,
    }),
  );
  expect(api.pedidos[0]).not.toHaveProperty('assinante');
}

async function abrirResultadoPublicado(page: Page, info: TestInfo): Promise<void> {
  await abrirResultado(page, info.project.name, {
    ...DOCUMENTO_PRONTO,
    impedimentosDaPrimeiraPublicacao: null,
  });
  const documento = documentoPronto();
  const planilha = {
    ...documento.arquivos[0],
    id: '019fa500-0000-7000-8000-000000000013',
    nome: PLANILHA,
    formato: { codigo: 'ODS' as FormatoDeDocumentoCodigo, rotulo: 'ODS' },
  };
  await rotear(page, DO_DOCUMENTO, (rota) =>
    responder(rota, { ...documento, arquivos: [...documento.arquivos, planilha] }),
  );
  await page.reload();
}

test('arquivo recusado continua pendente e permite outro envio', async ({ page }, testInfo) => {
  await abrirResultado(page, testInfo.project.name, DOCUMENTO_PRONTO);
  const assinados = await comAssinadosSimulados(page);
  assinados.recusarVerificacao.add(1);
  await enviarAssinado(page, PRIMEIRO);
  const parte = page.locator('sel-assinado-da-parte').first();
  await expect(parte.getByText('Último envio: Recusado')).toBeVisible({ timeout: 15_000 });
  await expect(parte.getByText(MOTIVO)).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'O que falta para os arquivos assinados' })
      .getByRole('listitem'),
  ).toHaveText([PRIMEIRO, SEGUNDO]);
  await enviarAssinado(page, PRIMEIRO);
  await expect(parte.getByText('Último envio: Confirmado')).toBeVisible({ timeout: 15_000 });
  expect(assinados.enviados).toHaveLength(2);
});

test('impedimentos aparecem em ordem e a recusa da publicação é mostrada', async ({
  page,
}, info) => {
  await prepararPublicacoes(page, info, false);
  await rotear(page, `${CAMINHO}/publicacoes`, (rota) =>
    responder(
      rota,
      {
        type: 'about:blank',
        title: RECUSA,
        status: 422,
        code: CODIGO,
        traceId: 'teste',
      },
      422,
    ),
  );
  await abrirFormulario(page);
  await expect(
    page.locator('#pub-form ul').filter({ hasText: MENSAGENS[0] }).getByRole('listitem'),
  ).toHaveText(MENSAGENS);
  await preencherPublicacao(page);
  await solicitarPublicacao(page);
  await confirmarPublicacao(page);
  await expect(page.getByRole('alert').filter({ hasText: RECUSA })).toBeVisible();
  await conferirAcessibilidade(page);
});

test('publicação confirmada envia o último assinado confirmado de cada PDF', async ({
  page,
}, info) => {
  const api = await prepararPublicacoes(page, info, true);
  await abrirFormulario(page);
  await expect(page.getByLabel('Quem assina')).toHaveCount(0);
  await expect(page.locator('button[form="pub-form"]')).toHaveAccessibleDescription(
    /Confira antes de publicar/,
  );
  await preencherPublicacao(page);
  await conferirAcessibilidade(page);
  await solicitarPublicacao(page);
  expect(api.pedidos).toHaveLength(0);
  await confirmarPublicacao(page);
  await conferirPedido(api);
});

test('mostra as colunas dos arquivos na política a 320 px', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await prepararPublicacoes(page, info, true);
  const documento = documentoParaPublicar(true);
  const arquivos = documento.arquivos.map((arquivo, indice) => ({
    ...arquivo,
    formato:
      indice === 0 ? arquivo.formato : { codigo: 'ODS' as FormatoDeDocumentoCodigo, rotulo: 'ODS' },
    colunas:
      indice === 0
        ? [
            { cabecalho: 'Inscrição', identificaPessoa: true },
            { cabecalho: 'Nota', identificaPessoa: false },
          ]
        : [
            { cabecalho: 'Inscrição', identificaPessoa: true },
            { cabecalho: 'Situação', identificaPessoa: false },
          ],
  }));
  await rotear(page, `${CAMINHO}/documentos-do-resultado/${DOCUMENTO}`, (rota) =>
    responder(rota, { ...documento, arquivos }),
  );
  await abrirFormulario(page);
  const politica = page.getByRole('region', { name: 'Política de divulgação do certame' });
  await expect(
    politica.getByRole('heading', { name: 'Dados que identificam a pessoa na lista gerada' }),
  ).toBeVisible();
  await expect(
    politica.getByRole('heading', { name: 'Colunas do resultado na lista gerada' }),
  ).toBeVisible();
  await expect(politica.getByRole('list').nth(1).getByRole('listitem')).toHaveText(['Inscrição']);
  await expect(politica.getByRole('list').nth(2).getByRole('listitem')).toHaveText([
    'Nota',
    'Situação',
  ]);
  await conferirAcessibilidade(page);
});

test('resultado publicado mantém a planilha e explica a indisponibilidade do PDF', async ({
  page,
}, info) => {
  await abrirResultadoPublicado(page, info);
  const explicacao = page.getByText(
    'Os PDFs gerados e os assinados que não foram publicados não estão mais disponíveis.',
  );
  await expect(explicacao).toBeVisible();
  await expect(explicacao.locator('xpath=ancestor-or-self::*[@role="alert"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Baixar ${PRIMEIRO}` })).toHaveCount(0);
  const baixar = page.getByRole('button', { name: `Baixar ${PLANILHA}` });
  await tabularAte(page, baixar);
  await expect(baixar).toBeFocused();
  await conferirAcessibilidade(page);
});
