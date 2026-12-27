import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import {
  aprovarCatalogoInicial,
  chamarApi,
  entrarComoPersona,
  OPERADOR_DO_ROTEIRO,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  prepararAcessosDaSimulacao,
} from '@uniplus/shared-e2e';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { novoRascunhoComEtapa } from '../fixtures/cenario-da-projecao';
import { irAoPasso } from '../support/navega-passo';
import { abrirOAssistente, gravarEAvancar } from '../support/passos-dos-documentos-na-ordem';

const PRAZO_DO_CENARIO_DE_DECLARACOES_MS = 900_000;
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
type Banca = ProcessoSeletivoDto['etapas'][number]['bancas'][number];

function declaracaoDaBanca(banca: Banca) {
  return {
    modalidadesDaConvocacao: banca.modalidadesDaConvocacao,
    declaracaoDeParticipacao: banca.declaracaoDeParticipacao,
    consequenciaDaAusencia: banca.consequenciaDaAusencia,
    limiteDeCadastrosPorAvaliador: banca.limiteDeCadastrosPorAvaliador,
    formaDaSessao: banca.formaDaSessao,
    formaDeAtribuicaoAosAvaliadores: banca.formaDeAtribuicaoAosAvaliadores,
    impedeQuemAvaliouDeJulgarORecurso: banca.impedeQuemAvaliouDeJulgarORecurso,
    criterioDeAtribuicaoDoRecurso: banca.criterioDeAtribuicaoDoRecurso,
    presidenciaPodeRedesignarAnalise: banca.presidenciaPodeRedesignarAnalise,
    presidenciaPodeRedesignarRecurso: banca.presidenciaPodeRedesignarRecurso,
    bancaQueJulgaORecurso: banca.bancaQueJulgaORecurso,
    itensDeConferencia: banca.itensDeConferencia,
    faixaDeIntegrantes: banca.regraDeDeliberacao?.faixaDeIntegrantes,
    temVicePresidente: banca.regraDeDeliberacao?.temVicePresidente,
  };
}

function declaracaoDaEtapa(etapa: ProcessoSeletivoDto['etapas'][number]) {
  return {
    chave: etapa.chave,
    bancas: etapa.bancas.map(declaracaoDaBanca),
    condicaoDoPublico: etapa.condicaoDoPublico,
    formasDeAberturaDosRecursos: etapa.publicacoes.recursos.map(
      (recurso) => recurso.parametros.formaDeAberturaDoRecurso,
    ),
    regraDeDivisaoDeVotos: etapa.regraDeDivisaoDeVotos,
    faseProdutoraChave: etapa.identificacao.faseProdutoraChave,
    etapaProdutoraChave: etapa.identificacao.etapaProdutoraChave,
    etapaDePreAnaliseChave: etapa.identificacao.etapaDePreAnaliseChave,
    escala: etapa.avaliacao.escalaDeAtendimento?.map((nivel) => nivel.chave),
  };
}

function declaracoes(processo: ProcessoSeletivoDto) {
  return {
    fases: processo.cronogramaFases.map((fase) => ({
      codigo: fase.codigo,
      assinantes: fase.assinantes,
      bancas: fase.bancasRequeridas.map(declaracaoDaBanca),
      etapaDePreAnaliseChave: fase.etapaDePreAnaliseChave,
      formaDeAberturaDoRecurso: fase.publicacoes.regraRecurso?.parametros.formaDeAberturaDoRecurso,
    })),
    etapas: processo.etapas.map(declaracaoDaEtapa),
  };
}

async function ler(id: string): Promise<ProcessoSeletivoDto> {
  const resposta = await chamarApi<ProcessoSeletivoDto>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `/api/selecao/processos-seletivos/${id}`,
  );
  expect(resposta.status).toBe(200);
  return resposta.corpo;
}

async function gravar(page: Page, id: string): Promise<void> {
  const respostas = ['cronograma-fases', 'etapas'].map((recurso) =>
    page.waitForResponse(
      (r) =>
        r.request().method() === 'PUT' &&
        new URL(r.url()).pathname === `/api/selecao/processos-seletivos/${id}/${recurso}`,
      { timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS },
    ),
  );
  await gravarEAvancar(page);
  for (const resposta of await Promise.all(respostas))
    expect(resposta.ok(), `PUT respondeu ${resposta.status()}`).toBe(true);
}

async function editarPrazo(page: Page): Promise<void> {
  const fase = page.locator('.fase-alternar').filter({ hasText: 'Resultado' }).first();
  await expect(fase).toBeVisible();
  if ((await fase.getAttribute('aria-expanded')) !== 'true') await fase.click();
  const prazo = page
    .getByRole('group', { name: /Prazo de interposição/ })
    .locator('input')
    .first();
  await expect(prazo).toHaveValue('2');
  await prazo.fill('3');
}

function anotarCenario(processo: ProcessoSeletivoDto, info: TestInfo): void {
  const declarada = (banca: Banca) =>
    banca.criterioDeAtribuicaoDoRecurso === 'SOMENTE_OUTRO_AVALIADOR' &&
    banca.presidenciaPodeRedesignarAnalise === true &&
    banca.presidenciaPodeRedesignarRecurso === false &&
    banca.bancaQueJulgaORecurso === 'OUTRA_BANCA_DA_ANALISE';
  const bancas = [
    ...processo.cronogramaFases.flatMap((fase) => fase.bancasRequeridas),
    ...processo.etapas.flatMap((etapa) => etapa.bancas),
  ];
  const preenchidas = {
    modalidades: bancas.some((banca) => (banca.modalidadesDaConvocacao?.length ?? 0) > 0),
    participacao: bancas.some((banca) => banca.declaracaoDeParticipacao != null),
    assinantes: processo.cronogramaFases.some((fase) => (fase.assinantes?.length ?? 0) > 0),
    aberturaEtapa: processo.etapas.some((etapa) =>
      etapa.publicacoes.recursos.some(
        (recurso) => recurso.parametros.formaDeAberturaDoRecurso != null,
      ),
    ),
    faixa: bancas.some((banca) => banca.regraDeDeliberacao?.faixaDeIntegrantes != null),
    condicaoDoPublico: processo.etapas.some((etapa) => (etapa.condicaoDoPublico?.length ?? 0) > 0),
    bancaDeFase: processo.cronogramaFases.some((fase) => fase.bancasRequeridas.some(declarada)),
    bancaDeEtapa: processo.etapas.some((etapa) => etapa.bancas.some(declarada)),
  };
  info.annotations.push({
    type: 'declarações',
    description: JSON.stringify(preenchidas),
  });
  expect(preenchidas.modalidades).toBe(true);
  expect(preenchidas.condicaoDoPublico).toBe(true);
  expect(preenchidas.bancaDeFase).toBe(true);
  expect(preenchidas.bancaDeEtapa).toBe(true);
}

async function executar(page: Page, id: string, info: TestInfo, editar: boolean): Promise<void> {
  const antes = await ler(id);
  anotarCenario(antes, info);
  await abrirOAssistente(page, id);
  await irAoPasso(page, 'Cronograma', info);
  if (editar) await editarPrazo(page);
  await gravar(page, id);
  const depois = await ler(id);
  expect(declaracoes(depois)).toEqual(declaracoes(antes));
  if (editar)
    expect(
      depois.cronogramaFases.find((fase) => fase.codigo === 'RESULTADO_FINAL')?.publicacoes
        .regraRecurso?.parametros.prazoValor,
    ).toBe(3);
}

test.beforeAll(async () => {
  test.setTimeout(PRAZO_DO_CENARIO_DE_DECLARACOES_MS);
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
});

function acompanharErros(page: Page): string[] {
  const erros: string[] = [];
  page.on('console', (mensagem) => {
    if (mensagem.type() === 'error') erros.push(mensagem.text());
  });
  page.on('pageerror', (erro) => erros.push(erro.message));
  return erros;
}

async function gravarPasso5(browser: Browser, info: TestInfo, editar: boolean): Promise<string[]> {
  test.setTimeout(PRAZO_DO_CENARIO_DE_DECLARACOES_MS);
  const id = await novoRascunhoComEtapa(`E2E declarações ${crypto.randomUUID()}`);
  const page = await entrarComoPersona(browser, APP, OPERADOR_DO_ROTEIRO, '/processo-seletivo');
  const erros = acompanharErros(page);
  try {
    await executar(page, id, info, editar);
    return erros;
  } finally {
    await page.context().close();
  }
}

test('grava o Passo 5 sem alterar', async ({ browser }, info) => {
  const erros = await gravarPasso5(browser, info, false);
  expect(erros, 'Erros de console ou pageerror').toEqual([]);
});

test('edita na fase e grava', async ({ browser }, info) => {
  const erros = await gravarPasso5(browser, info, true);
  expect(erros, 'Erros de console ou pageerror').toEqual([]);
});
