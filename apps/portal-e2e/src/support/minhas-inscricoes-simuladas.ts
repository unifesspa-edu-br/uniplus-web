import type { Page, Request, Route } from '@playwright/test';
import type {
  ConvocacaoDaInscricaoDto,
  ManifestacaoDeInteresseDoCandidatoDto,
  MinhaInscricaoDto,
  MotivoDasInscricoesFechadasCodigo,
  SituacaoDoPrazoDeEnvioCodigo,
  SituacaoInscricaoCodigo,
  SituacaoSemChamadaComPrazoCodigo,
} from '@uniplus/shared-data/selecao';

const ROTULO_DO_MOTIVO = {
  PERIODO_ENCERRADO: 'Período de inscrição encerrado',
  PERIODO_NAO_INICIADO: 'Período de inscrição não iniciado',
} as const;

export interface CursoEscolhido {
  readonly nome: string;
}

export interface RascunhoSemContinuar {
  readonly indice: number;
  readonly nomeDoProcesso: string;
  readonly motivo: keyof typeof ROTULO_DO_MOTIVO;
  readonly cursos: readonly CursoEscolhido[];
}

export const SEM_ACOES: MinhaInscricaoDto['acoes'] = {
  podeContinuar: false,
  podeCorrigir: false,
  podeCancelar: false,
  podeDescartar: false,
};

function opcoesDeCurso(cursos: readonly CursoEscolhido[]): MinhaInscricaoDto['opcoesDeCurso'] {
  return cursos.map(({ nome }, posicao) => ({
    ordem: posicao + 1,
    nome,
  }));
}

export function motivoInformado(
  motivo: RascunhoSemContinuar['motivo'],
): MinhaInscricaoDto['motivoDasInscricoesFechadas'] {
  return {
    codigo: motivo as MotivoDasInscricoesFechadasCodigo,
    rotulo: ROTULO_DO_MOTIVO[motivo],
  };
}

function identificacaoDaInscricao(
  indice: number,
): Pick<MinhaInscricaoDto, 'inscricaoId' | 'processoSeletivoId'> {
  const sufixo = String(indice).padStart(12, '0');
  return {
    inscricaoId: `01960000-0000-7000-0001-${sufixo}`,
    processoSeletivoId: `01960000-0000-7000-0002-${sufixo}`,
  };
}

/**
 * O rascunho que a API não deixa continuar, com o motivo que ela informa. Os enums do contrato só
 * entram como tipo: importá-los como valor carrega o Angular no processo do Playwright.
 */
export function rascunhoSemContinuar(dados: RascunhoSemContinuar): MinhaInscricaoDto {
  return {
    ...identificacaoDaInscricao(dados.indice),
    nomeDoProcesso: dados.nomeDoProcesso,
    numeroInscricao: null,
    situacao: { codigo: 'RASCUNHO' as SituacaoInscricaoCodigo, rotulo: 'Rascunho' },
    opcoesDeCurso: opcoesDeCurso(dados.cursos),
    canceladaEm: null,
    motivoDoCancelamento: null,
    acoes: SEM_ACOES,
    motivoDasInscricoesFechadas: motivoInformado(dados.motivo),
    numeroDoUltimoComprovante: null,
  };
}

const CAMINHO_DA_LISTA = /\/api\/selecao\/minhas-inscricoes(\?.*)?$/;
const CAMINHO_DAS_CONVOCACOES =
  /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/convocacoes$/;
const CAMINHO_DOS_RESULTADOS = /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/resultados$/;
const CAMINHO_DOS_RECURSOS = /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/recursos$/;

/**
 * A API fica em outra origem e a requisição leva o token: a pré-checagem do navegador recebe de
 * volta os mesmos cabeçalhos que pediu, para a simulação não depender de quais o portal envia.
 */
export function cabecalhosDeCors(pedido: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers':
      pedido.headers()['access-control-request-headers'] ?? 'authorization, accept',
  };
}

/** Só a leitura e a pré-checagem são simuladas; qualquer outro método segue à rede. */
function responderLeitura(rota: Route, recurso: string, corpo: unknown): Promise<void> {
  const metodo = rota.request().method();
  if (metodo !== 'GET' && metodo !== 'OPTIONS') return rota.fallback();
  const headers = cabecalhosDeCors(rota.request());
  if (metodo === 'OPTIONS') return rota.fulfill({ status: 204, headers });
  return rota.fulfill({
    status: 200,
    contentType: `application/vnd.uniplus.${recurso}.v1+json`,
    headers,
    body: JSON.stringify(corpo),
  });
}

const CAMINHO_DA_MANIFESTACAO = /\/inscricao\/manifestacao-de-interesse$/;
const MANIFESTACAO_NAO_PREVISTA: ManifestacaoDeInteresseDoCandidatoDto = {
  situacaoSemChamada: {
    codigo: 'NAO_PREVISTA' as SituacaoSemChamadaComPrazoCodigo,
    rotulo: 'Não prevista',
  },
  curso: null,
  chamadas: [],
};

/** No contexto, e não na página, para a simulação própria de um teste valer em qualquer ordem. */
async function simularProcessoSemManifestacao(page: Page): Promise<void> {
  await page
    .context()
    .route(CAMINHO_DA_MANIFESTACAO, (rota) =>
      responderLeitura(rota, 'manifestacao-de-interesse-do-candidato', MANIFESTACAO_NAO_PREVISTA),
    );
}

function leiturasDaLista(
  inscricoes: readonly MinhaInscricaoDto[],
  convocacoes: readonly ConvocacaoDaInscricaoDto[],
) {
  return [
    [CAMINHO_DA_LISTA, 'minhas-inscricoes', inscricoes],
    [CAMINHO_DAS_CONVOCACOES, 'convocacoes-da-inscricao', convocacoes],
    [CAMINHO_DOS_RESULTADOS, 'resultados-da-inscricao', []],
    [CAMINHO_DOS_RECURSOS, 'recursos-da-inscricao', []],
  ] as const;
}

/**
 * Responde às leituras de «Minhas inscrições»: a lista, com as inscrições informadas, e o que a
 * tela consulta para cada inscrição enviada, igual para todas elas.
 */
export async function simularMinhasInscricoes(
  page: Page,
  inscricoes: readonly MinhaInscricaoDto[],
  convocacoes: readonly ConvocacaoDaInscricaoDto[] = [],
): Promise<void> {
  await simularProcessoSemManifestacao(page);
  for (const [caminho, recurso, corpo] of leiturasDaLista(inscricoes, convocacoes)) {
    await page.route(caminho, (rota) => responderLeitura(rota, recurso, corpo));
  }
}

/** Convocação com o prazo de envio aberto e o formulário ainda sem rascunho. */
export const CONVOCACAO_SIMULADA: ConvocacaoDaInscricaoDto = {
  id: '0199e000-0000-7000-8000-0000000000c1',
  numeroDaChamada: 1,
  faseChave: 'HABILITACAO',
  ofertaCursoId: '0199e000-0000-7000-8000-0000000000f1',
  nomeDoCurso: 'Física (Licenciatura) — Unidade Exemplo — Marabá — Noturno',
  modalidadeCodigo: 'LB_EP',
  modalidadeNome: 'Escola pública com baixa renda',
  temParecerPreliminar: false,
  formularios: [
    {
      codigo: 'HABILITACAO',
      titulo: 'Habilitação',
      inicioDoEnvio: '2027-02-03T12:00:00Z',
      fimDoEnvio: '2027-02-04T21:00:00Z',
      situacaoDoPrazo: { codigo: 'ABERTO' as SituacaoDoPrazoDeEnvioCodigo, rotulo: 'Aberto' },
      situacao: null,
      enviadoEm: null,
      jaEnviado: false,
      aceitaRascunho: true,
      numeroDoUltimoComprovante: null,
      alteracaoNaoEnviada: false,
      aceitaEnvio: true,
      impedimentosDoEnvio: [],
      itensComPedidoDeReenvio: 0,
      itensAReenviar: 0,
    },
  ],
};

export const INSCRICAO_SIMULADA_ID = '0199e000-0000-7000-8000-0000000000e1';
export const PROCESSO_SIMULADO_ID = '0199e000-0000-7000-8000-000000000001';

const IDENTIFICACAO_SIMULADA = {
  inscricaoId: INSCRICAO_SIMULADA_ID,
  processoSeletivoId: PROCESSO_SIMULADO_ID,
  nomeDoProcesso: 'Processo de teste',
  opcoesDeCurso: [],
  canceladaEm: null,
  motivoDoCancelamento: null,
  motivoDasInscricoesFechadas: null,
};

/** Inscrição do processo simulado, com ações e identificadores do contrato. */
export function inscricaoSimulada(enviada = false): MinhaInscricaoDto {
  return {
    ...IDENTIFICACAO_SIMULADA,
    numeroInscricao: enviada ? '2027-000001' : null,
    situacao: {
      codigo: (enviada ? 'ENVIADA' : 'RASCUNHO') as SituacaoInscricaoCodigo,
      rotulo: enviada ? 'Enviada' : 'Rascunho',
    },
    acoes: { ...SEM_ACOES, podeContinuar: !enviada, podeCorrigir: enviada },
    numeroDoUltimoComprovante: enviada ? 7 : null,
  };
}
