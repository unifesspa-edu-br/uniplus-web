import { expect, test, type Page, type Response, type TestInfo } from '@playwright/test';
import {
  chamarApi,
  entrarComoPersona,
  OPERADOR_DO_ROTEIRO,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { preencherAto, publicar } from '../fixtures/publicacao-do-rascunho';
import { ApiDaRetificacao, deslocarData } from '../fixtures/retificacao-da-api';
import {
  assinantesDoDocumento,
  declararAssinantes,
  porFase,
  prepararAssinante,
  type AssinantesPorFase,
} from '../support/assinantes-do-processo';
import { cadastrarOProcesso } from '../support/cadastro-do-processo-do-rascunho';
import { escolherArquivo, prepararDocumento } from '../support/documento-da-importacao';
import { irAoPasso } from '../support/navega-passo';
import { anexarEdital } from '../support/passos-do-cadastro-inicial';
import { gravarEAvancar } from '../support/passos-dos-documentos-na-ordem';

const PRAZO_DO_CENARIO_MS = 900_000;
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
const PESSOAS_QUE_ASSINAM = ['betina.neves', 'diogo.souza'];
const processos = '/api/selecao/processos-seletivos';

function esperarEnvio(pagina: Page, metodo: string, caminho: string): Promise<Response> {
  return pagina.waitForResponse(
    (item) => item.request().method() === metodo && new URL(item.url()).pathname === caminho,
    { timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS },
  );
}

async function importarECadastrar(pagina: Page, texto: string): Promise<string> {
  const importacao = await escolherArquivo(pagina, texto);
  expect(importacao.status(), await importacao.text()).toBe(201);
  const { id } = (await importacao.json()) as { id: string };
  await cadastrarOProcesso(pagina, id);
  await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/${id}$`));
  return id;
}

async function adiarOFimDaUltimaFase(pagina: Page): Promise<void> {
  const fases = pagina.locator('.fase-alternar');
  await expect(fases.first()).toBeVisible();
  const ultima = (await fases.count()) - 1;
  await fases.nth(ultima).click();
  const fim = pagina.locator(`#cr-fim-${ultima}`);
  await expect(fim).not.toHaveValue('');
  await fim.fill(deslocarData(await fim.inputValue(), 1));
}

/** Devolve as listas de assinantes que a tela enviou na gravação do cronograma. */
async function mudarADataEGravar(pagina: Page, id: string, info: TestInfo) {
  await irAoPasso(pagina, 'Cronograma', info);
  await adiarOFimDaUltimaFase(pagina);
  const cronograma = esperarEnvio(pagina, 'PUT', `${processos}/${id}/cronograma-fases`);
  const etapas = esperarEnvio(pagina, 'PUT', `${processos}/${id}/etapas`);
  await gravarEAvancar(pagina);
  const [gravacao, gravacaoDasEtapas] = await Promise.all([cronograma, etapas]);
  expect(gravacao.status(), await gravacao.text()).toBe(204);
  expect(gravacaoDasEtapas.ok(), await gravacaoDasEtapas.text()).toBe(true);
  const enviadas = gravacao.request().postDataJSON() as { assinantes?: string[] }[];
  return enviadas.flatMap((fase) => (fase.assinantes === undefined ? [] : [fase.assinantes]));
}

async function assinantesNoProcesso(id: string): Promise<AssinantesPorFase> {
  const resposta = await chamarApi<ProcessoSeletivoDto>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `${processos}/${id}`,
  );
  expect(resposta.status).toBe(200);
  return porFase(resposta.corpo.cronogramaFases.map((fase) => [fase.codigo, fase.assinantes]));
}

async function publicarPeloAssistente(pagina: Page, id: string): Promise<void> {
  await anexarEdital(pagina, id);
  await preencherAto(pagina);
  const publicacao = esperarEnvio(pagina, 'POST', `${processos}/${id}/publicacao`);
  await publicar(pagina, id);
  const resultado = await publicacao;
  expect(resultado.ok(), await resultado.text()).toBe(true);
}

function fimDaUltimaFase(fases: readonly { readonly fim: string }[]): number {
  return Date.parse(fases[fases.length - 1].fim);
}

async function prepararCenario() {
  const documento = await prepararDocumento();
  const unidadeId = await unidadeDoCertame();
  const codigos: string[] = [];
  for (const persona of PESSOAS_QUE_ASSINAM) {
    codigos.push(await prepararAssinante(unidadeId, persona));
  }
  return declararAssinantes(documento.texto, codigos);
}

async function conferirVersaoPublicada(id: string, texto: string, assinantes: AssinantesPorFase) {
  const { documento } = await new ApiDaRetificacao(id).versao();
  expect(assinantesDoDocumento(documento)).toStrictEqual(assinantes);
  const { cronograma } = JSON.parse(texto) as typeof documento;
  const fimAdiado = Date.parse(deslocarData(cronograma.fases.at(-1)?.fim ?? '', 1));
  expect(fimDaUltimaFase(documento.cronograma.fases)).toBe(fimAdiado);
}

test('mantém os assinantes do processo importado ao mudar uma data, gravar e publicar', async ({
  browser,
}, info) => {
  test.setTimeout(PRAZO_DO_CENARIO_MS);
  const cenario = await prepararCenario();
  const pagina = await entrarComoPersona(
    browser,
    APLICACAO,
    OPERADOR_DO_ROTEIRO,
    '/processo-seletivo',
  );
  try {
    const id = await importarECadastrar(pagina, cenario.texto);
    expect(await mudarADataEGravar(pagina, id, info)).toStrictEqual(
      Object.values(cenario.assinantes),
    );
    expect(await assinantesNoProcesso(id)).toStrictEqual(cenario.assinantes);
    await publicarPeloAssistente(pagina, id);
    await conferirVersaoPublicada(id, cenario.texto, cenario.assinantes);
  } finally {
    await pagina.context().close();
  }
});
