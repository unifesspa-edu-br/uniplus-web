import type { Page, Route } from '@playwright/test';
import type {
  SituacaoInscricaoCodigo,
  BlocoSistemaCodigo,
  TipoPaginaFormularioCodigo,
  FormularioApresentadoDoProcessoDto,
  ComprovanteDaInscricaoDto,
  InscricaoDto,
  InscricaoRequest,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from './keycloak-login';
import {
  INSCRICAO_SIMULADA_ID,
  PROCESSO_SIMULADO_ID,
  inscricaoSimulada,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

export { PROCESSO_SIMULADO_ID } from './minhas-inscricoes-simuladas';

export async function abrirInscricaoSimulada(page: Page, enviada = false): Promise<void> {
  await simularMinhasInscricoes(page, [inscricaoSimulada(enviada)]);
  await page.goto(`/inscricao/${PROCESSO_SIMULADO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_SIMULADO_ID}`),
  });
}

export const FISICA = 'Física (Licenciatura) — Campus Marabá — Marabá — Matutino';
export const DIREITO =
  'Direito (Bacharelado) — Campus Marabá — Marabá — Integral (Vespertino e Noturno)';
export const PERGUNTA =
  'Caso não seja classificado(a) na 1ª chamada, em qual curso você deseja ficar na lista de espera, com futura manifestação de interesse?';
const ID = INSCRICAO_SIMULADA_ID;
const ofertas = [FISICA, DIREITO].map((nome, i) => ({
  ofertaCursoOrigemId: `oferta-${i + 1}`,
  nome,
  cidadeDoLocalDeOferta: 'Marabá',
  regimeDeTurno: 'REGULAR',
  cursoNome: nome,
  cursoGrau: 'Bacharelado',
  unidadeOfertanteNome: 'Campus Marabá',
  turnos: [],
}));
const avaliacao = {
  modalidades: {
    derivada: true,
    situacao: { codigo: 'CONCORRE', rotulo: 'Concorrendo' },
    itens: [],
    pendencias: [],
  },
  documentos: { fases: [] },
};
const formulario: FormularioApresentadoDoProcessoDto = {
  codigo: 'INSCRICAO',
  obrigatorio: true,
  comprovacaoDocumental: null,
  dependenciasDaAvaliacao: null,
  dependenciasDoFator: null,
  faseId: 'fase',
  formulario: {
    titulo: 'Inscrição',
    paginas: [
      {
        codigo: 'REVISAO',
        codigoNasRegras: null,
        ordem: 0,
        tipo: { codigo: 'BLOCO' as TipoPaginaFormularioCodigo, rotulo: 'Bloco' },
        bloco: { codigo: 'REVISAO_E_ACEITE' as BlocoSistemaCodigo, rotulo: 'Revisão' },
        apresentacao: { titulo: 'Revisão e aceite', descricao: null, aviso: null },
      },
    ],
    termos: [],
    coleta: { itens: [], grupos: [] },
    pressupostos: { datasDeReferenciaDosDados: [], fusoDoEnvio: 'America/Belem', dados: [] },
    regras: { paginas: [], termos: [], derivacoes: [], agregados: [] },
  },
};

const baseDaInscricao = {
  id: ID,
  processoSeletivoId: PROCESSO_SIMULADO_ID,
  situacao: { codigo: 'RASCUNHO' as SituacaoInscricaoCodigo, rotulo: 'Rascunho' },
  numeroInscricao: null,
  eTag: '"inscricao:1"',
  formulariosEnviados: [],
  formulario: {
    versaoFormularioId: 'versao',
    respostas: {},
    derivados: {},
    datasDeReferenciaDosDerivados: {},
    grupos: {},
    aceites: [],
  },
  avaliacao: avaliacao as InscricaoDto['avaliacao'],
};

function inscricao(indica: boolean, umaOferta: boolean): InscricaoDto {
  return {
    ...baseDaInscricao,
    escolhasDeCurso: {
      ofertaCursoId: 'oferta-1',
      ofertaCursoSegundaOpcaoId: umaOferta ? null : 'oferta-2',
      ofertaCursoListaDeEsperaId: null,
      indicaCursoDaListaDeEspera: indica,
      numeroDeOpcoesDeCurso: umaOferta ? 1 : 2,
      ofertas: umaOferta ? ofertas.slice(0, 1) : ofertas,
    },
  };
}

const fusoHorario = { id: 'America/Belem', nome: 'Belém (PA)' };
const baseDoComprovante = {
  inscricao: {
    inscricaoId: ID,
    numero: 1,
    total: 1,
    vale: true,
    numeroAnterior: null,
    numeroSeguinte: null,
    envio: {
      numeroInscricao: '2027-000001',
      enviadoEm: '2026-12-01T12:00:00Z',
      fusoHorario,
      hashIntegridade: 'a'.repeat(64),
    },
    cancelamento: null,
    prazoDaCorrecao: { fim: '2027-12-20T00:00:00Z', fusoHorario, aberto: true },
  },
  processo: {
    processoSeletivoId: PROCESSO_SIMULADO_ID,
    nomeDoProcesso: 'Processo de teste',
    identificadorDoProcesso: 'Edital de teste',
    unidadeAdministradora: 'Unidade de teste',
  },
  candidato: {
    nomeCivil: 'Pessoa de Teste',
    nomeSocial: null,
    usaNomeSocial: false,
    cpfMascarado: '***.000.000-**',
  },
  formulario: { secoes: [], derivados: [], termosAceitos: [], documentos: [] },
};

export function comprovante(indica: boolean, ordem: 1 | 2 | null): ComprovanteDaInscricaoDto {
  return {
    ...baseDoComprovante,
    escolhasDeCurso: {
      numeroDeOpcoesDeCurso: 2,
      indicaCursoDaListaDeEspera: indica,
      ordemDaOpcaoNaListaDeEspera: ordem,
      opcoesDeCurso: [FISICA, DIREITO].map((nome, i) => ({ ordem: i + 1, nome, modalidades: [] })),
    },
  };
}

type Estado = { enviado?: InscricaoRequest; indica: boolean; umaOferta: boolean };
export const CABECALHOS_DA_API = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, if-match, idempotency-key',
};
const recibo = {
  inscricaoId: ID,
  numeroInscricao: '2027-000001',
  numeroDoComprovante: 1,
  instante: '2026-12-01T12:00:00Z',
};

function responderInscricao(rota: Route, estado: Estado) {
  const url = rota.request().url();
  const headers = CABECALHOS_DA_API;
  if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers });
  if (url.endsWith('/formularios')) return rota.fulfill({ headers, json: [formulario] });
  if (url.endsWith('/avaliacoes')) return rota.fulfill({ headers, json: avaliacao });
  if (url.endsWith('/envio')) {
    estado.enviado = rota.request().postDataJSON() as InscricaoRequest;
    return rota.fulfill({ headers, json: recibo });
  }
  return rota.fulfill({ headers, json: inscricao(estado.indica, estado.umaOferta) });
}

async function simularApi(page: Page, estado: Estado): Promise<void> {
  await page.route(
    /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao(?:\/(?:formularios|avaliacoes|envio))?$/,
    (rota) => responderInscricao(rota, estado),
  );
  await page.route(/\/api\/selecao\/inscricoes\/[^/]+\/comprovantes\/1$/, (rota) => {
    const id = estado.enviado?.ofertaCursoListaDeEsperaId;
    return rota.fulfill({
      headers: CABECALHOS_DA_API,
      json: comprovante(estado.indica, id === 'oferta-2' ? 2 : id ? 1 : null),
    });
  });
}

export async function abrirListaSimulada(page: Page, indica = true, umaOferta = false) {
  const estado: Estado = { indica, umaOferta };
  await simularApi(page, estado);
  await abrirInscricaoSimulada(page);
  return () => estado.enviado;
}
