import type { Page, Route } from '@playwright/test';
import { PROCESSO_PUBLICADO_DA_MEDICINA } from '../fixtures/consulta-da-medicina';
import { ApiDaProvaPresencial } from './api-da-prova-presencial';
import { responder } from './responder';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
};

const PROCESSO_EM_RASCUNHO = {
  ...PROCESSO_PUBLICADO_DA_MEDICINA,
  situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
  atendimentoEspecializado: { condicoes: [], recursos: [], tiposDeficiencia: [] },
  configuracaoTaxaInscricao: null,
  provaPresencial: null,
};

const CONDICOES = [
  { id: '01a0d640-0000-7000-8000-000000000003', codigo: 'SURDEZ', nome: 'Surdez' },
];

const ROTA_DO_PROCESSO = new RegExp(
  `/api/selecao/processos-seletivos/${PROCESSO_PUBLICADO_DA_MEDICINA.id}$`,
);

const ROTA_DA_GRAVACAO = new RegExp(
  `/api/selecao/processos-seletivos/${PROCESSO_PUBLICADO_DA_MEDICINA.id}/(atendimento-especializado|taxa-inscricao)(?:\\?.*)?$`,
);

export async function instalarApiDaRecusa(page: Page, somenteCampo = false): Promise<void> {
  await new ApiDaProvaPresencial().instalar(page);
  await responder(page, ROTA_DO_PROCESSO, PROCESSO_EM_RASCUNHO, CABECALHOS);
  await responder(
    page,
    /\/api\/configuracao\/condicoes-atendimento(?:\?.*)?$/,
    CONDICOES,
    CABECALHOS,
  );
  await page.route(ROTA_DA_GRAVACAO, (route) => recusarGravacao(route, somenteCampo));
}

async function recusarGravacao(route: Route, somenteCampo: boolean): Promise<void> {
  if (route.request().method() === 'OPTIONS')
    return route.fulfill({ status: 204, headers: CABECALHOS });
  if (route.request().method() !== 'PUT') return route.fallback();
  const atendimento = route.request().url().includes('atendimento-especializado');
  await route.fulfill(respostaDaRecusa(atendimento ? 'condicaoIds' : 'cobra', somenteCampo));
}

function respostaDaRecusa(campo: string, somenteCampo: boolean) {
  return {
    status: 422,
    headers: CABECALHOS,
    contentType: 'application/problem+json',
    body: JSON.stringify(problemaDaRecusa(campo, somenteCampo)),
  };
}

function problemaDaRecusa(campo: string, somenteCampo: boolean) {
  return {
    title: 'Recusa',
    status: 422,
    code: 'recusa',
    errors: [
      { field: campo, code: 'campo', message: 'Confira o campo.' },
      ...(!somenteCampo ? [{ code: 'geral', message: 'Confira o processo.' }] : []),
    ],
  };
}
