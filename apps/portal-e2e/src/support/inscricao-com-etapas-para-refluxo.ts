import type { Page, Route } from '@playwright/test';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { avaliacao, formulario, inscricao } from './inscricao-para-refluxo';
import { keycloakLogin } from './keycloak-login';
import { CABECALHOS_DA_API } from './lista-de-espera-simulada';
import { PROCESSO_ID } from './persona-da-inscricao';

export const ROTULO_DO_GRUPO =
  'Pessoa integrante da composição familiar com renda mensal declarada';
export const ROTULO_DA_PENDENCIA =
  'Você é pessoa com deficiência? Informe a documentação comprobatória conforme o edital';

const ocorrencias = { minimo: 0, maximo: 3, incluiCandidato: false };
const regra = {
  exibicao: null,
  obrigatoriedade: { tipo: 'NUNCA', predicado: null },
  restricoes: [],
  impedimento: null,
};
const paginas = [
  {
    codigo: 'GRUPO',
    codigoNasRegras: 'Inscricao:GRUPO',
    ordem: 0,
    tipo: { codigo: 'SECAO', rotulo: 'Seção' },
    bloco: null,
    apresentacao: { titulo: 'Composição familiar', descricao: null, aviso: null },
  },
  {
    codigo: 'DOCUMENTOS',
    codigoNasRegras: null,
    ordem: 1,
    tipo: { codigo: 'BLOCO', rotulo: 'Bloco' },
    bloco: { codigo: 'COMPROVACAO_DOCUMENTAL', rotulo: 'Comprovação documental' },
    apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
  },
];
const campo = {
  dadoCodigo: 'PCD',
  ordem: 0,
  paginaCodigo: 'Inscricao:GRUPO',
  formato: null,
  valoresSelecionaveis: null,
  apresentacao: {
    rotulo: ROTULO_DA_PENDENCIA,
    tipoDeCampo: { codigo: 'TEXTO', rotulo: 'Texto' },
    ajuda: null,
    pedirConfirmacao: false,
  },
};
const formularioDasEtapas = {
  ...formulario,
  formulario: {
    ...formulario.formulario,
    paginas,
    coleta: {
      itens: [campo],
      grupos: [
        {
          codigo: 'FAMILIA',
          paginaCodigo: 'Inscricao:GRUPO',
          ordem: 1,
          rotulo: ROTULO_DO_GRUPO,
          ocorrencias,
          subitens: [],
        },
      ],
    },
    regras: {
      ...formulario.formulario.regras,
      paginas: [
        {
          codigo: 'Inscricao:GRUPO',
          exibicao: null,
          itens: [{ dadoCodigo: 'PCD', oferta: null, formato: null, regras: regra }],
          grupos: [{ codigo: 'FAMILIA', ocorrencias, regras: regra, subitens: [] }],
        },
      ],
    },
  },
} as FormularioApresentadoDoProcessoDto;
const avaliacaoDasEtapas = {
  ...avaliacao,
  documentos: {
    fases: [
      {
        faseId: 'fase',
        codigo: 'INSCRICAO',
        ordem: 1,
        documentos: [],
        pendencias: [
          { dadoCodigo: 'PCD', rotulo: ROTULO_DA_PENDENCIA, secaoCodigo: 'Inscricao:GRUPO' },
        ],
      },
    ],
  },
};

function responder(rota: Route): Promise<void> {
  const headers = CABECALHOS_DA_API;
  if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers });
  const url = rota.request().url();
  const json = url.endsWith('/formularios')
    ? [formularioDasEtapas]
    : url.endsWith('/avaliacoes')
      ? avaliacaoDasEtapas
      : { ...inscricao(false), avaliacao: avaliacaoDasEtapas };
  return rota.fulfill({ headers, json });
}

export async function abrirEtapasParaRefluxo(page: Page): Promise<void> {
  await page.route(
    /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao(?:\/(?:formularios|avaliacoes))?$/,
    responder,
  );
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
}
