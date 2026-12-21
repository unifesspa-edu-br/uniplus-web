import { expect, type Page, type TestInfo } from '@playwright/test';
import { faseDoServidor } from '../fixtures/cronograma-do-servidor';
import {
  ID_DO_PROCESSO_COMPLETO,
  PROCESSO_PUBLICADO_COMPLETO,
  UNIDADE_RESPONSAVEL_DA_FASE,
} from '../fixtures/processo-publicado-completo';
import { CORS, mockarApi, novoCapturado, problema, recusar } from './api-da-unidade-da-fase';
import { irAoPasso } from './navega-passo';
import { abrirAFase } from './passo-das-decisoes';
import { instalarPreferencia, temaDoProject } from './tema';

const ID_DA_FASE_CITADA = '01a0d640-0000-7000-8000-0000000000e1';
export const MENSAGEM = 'A fase citada como data de referência não está no cronograma.';
export const CODIGO = 'uniplus.selecao.referencia_temporal.fase_fora_do_cronograma';
export const ROTULO = 'Data de referência dos dados desta fase';
export const TIPO = '#fase-COLETA_INSCRICAO-referencia-tipo';
export const FASE = '#fase-COLETA_INSCRICAO-referencia-fase';
export const ID_RECUSA = 'fase-COLETA_INSCRICAO-referencia-recusa';

function fasesDoCenario() {
  const primeira = novoCapturado(UNIDADE_RESPONSAVEL_DA_FASE).fase;
  const referenciaTemporalDosDados = {
    tipo: { codigo: 'FIM_FASE', rotulo: 'Fim de uma fase' },
    tipoFaseId: ID_DA_FASE_CITADA,
    data: null,
  };
  const citada = faseDoServidor({
    id: ID_DA_FASE_CITADA,
    codigo: 'HABILITACAO',
    tipoFase: { origemId: ID_DA_FASE_CITADA, coletaInscricao: false },
    cronograma: { ordem: 2, unidadeResponsavel: UNIDADE_RESPONSAVEL_DA_FASE },
  });
  return [{ ...primeira, referenciaTemporalDosDados }, citada];
}

function detalheDoCenario() {
  return {
    ...PROCESSO_PUBLICADO_COMPLETO,
    situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
    cronogramaFases: fasesDoCenario(),
    formularios: PROCESSO_PUBLICADO_COMPLETO.formularios.map((formulario) =>
      formulario.codigo === 'RECURSO_HOMOLOGACAO'
        ? { ...formulario, faseId: ID_DA_FASE_CITADA }
        : formulario,
    ),
    atendimentoEspecializado: null,
    regrasDeComprovacao: PROCESSO_PUBLICADO_COMPLETO.regrasDeComprovacao.slice(0, 1),
    classificacao: { ...PROCESSO_PUBLICADO_COMPLETO.classificacao, regrasEliminacao: [] },
  };
}

async function mockarDetalhe(page: Page): Promise<void> {
  const detalhe = detalheDoCenario();
  await page.route(
    new RegExp(`/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}$`),
    async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      await route.fulfill({ json: detalhe, headers: CORS });
    },
  );
}

async function mockarRecusa(page: Page): Promise<void> {
  await page.route('**/cronograma-fases', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    await recusar(
      route,
      problema(422, 'uniplus.validacao', 'Validação', [
        { field: 'fases[0].referenciaTemporalDosDados', code: CODIGO, message: MENSAGEM },
      ]),
    );
  });
}

export async function abrirCronograma(page: Page, testInfo: TestInfo): Promise<void> {
  await mockarApi(page, novoCapturado(UNIDADE_RESPONSAVEL_DA_FASE));
  await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  await mockarDetalhe(page);
  await mockarRecusa(page);
  await page.goto(`/processo-seletivo/${ID_DO_PROCESSO_COMPLETO}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await irAoPasso(page, 'Cronograma', testInfo);
  await abrirAFase(page);
}
