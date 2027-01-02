import type { Page, Route } from '@playwright/test';
import type {
  ManifestacaoDeInteresseCodigo,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import type {
  ManifestacaoDaChamadaDto,
  PrazoDaManifestacaoDto,
  ProblemDetails,
  ManifestacaoDeInteresseDaFaseDto,
  ProcessoSeletivoResumoDto,
  SnapshotVigenteDto,
} from '@uniplus/shared-data/selecao';

/** A API simulada da manifestação de interesse, com um processo e pessoas fictícios. */

export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
const FASE_ID = '01960000-0000-7000-0000-0000000005f1';
export const CAMINHO_DA_PAGINA = `/manifestacoes-de-interesse/${PROCESSO_ID}/MATRICULA`;
export const PRAZO_GRAVADO: PrazoDaManifestacaoDto = {
  numeroDaChamada: 1,
  inicio: '2027-02-10T11:00:00.123456+00:00',
  fim: '2027-02-12T21:00:59+00:00',
  definidoEm: '2027-02-01T12:00:00+00:00',
};

const NOME_DO_PROCESSO = 'Processo Seletivo Fictício 2027';
const PUBLICADO = {
  codigo:
    'PUBLICADO' satisfies `${SituacaoDoProcessoSeletivoCodigo.PUBLICADO}` as SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
  rotulo: 'Publicado',
};
const FASE = {
  id: FASE_ID,
  chave: 'MATRICULA',
  codigo: 'MATRICULA',
  tipoFase: { organizadaEmChamadas: true },
  cronograma: { inicio: '2027-01-29T15:00:00Z', fim: '2027-02-02T21:00:00Z' },
};
const RESUMO: ProcessoSeletivoResumoDto = {
  id: PROCESSO_ID,
  nome: NOME_DO_PROCESSO,
  situacao: PUBLICADO,
  tipoProcesso: {
    origemId: '01960000-0000-7000-0000-0000000005b1',
    codigo: 'PS',
    nome: 'Processo seletivo',
  },
  criadoEm: '2027-01-01T00:00:00Z',
};
const PREVISAO: ManifestacaoDeInteresseDaFaseDto = {
  manifestacaoDeInteresse: {
    codigo:
      'CONFIRMA_A_CADA_CHAMADA' satisfies `${ManifestacaoDeInteresseCodigo.CONFIRMA_A_CADA_CHAMADA}` as ManifestacaoDeInteresseCodigo.CONFIRMA_A_CADA_CHAMADA,
    rotulo: 'A cada chamada',
  },
};
const VERSAO_PUBLICADA: SnapshotVigenteDto = {
  snapshotPublicacaoId: '01960000-0000-7000-0000-00000000b001',
  atoId: '01960000-0000-7000-0000-00000000b002',
  schemaVersion: '1.0',
  algoritmoHash: 'SHA-256',
  hashConfiguracao: 'a'.repeat(64),
  hashEdital: 'b'.repeat(64),
  configuracao: {
    nome: NOME_DO_PROCESSO,
    cronogramaFases: { fases: [{ ...FASE, organizadaEmChamadas: true }] },
  },
};
const CONFIRMACOES: readonly ManifestacaoDaChamadaDto[] = [
  {
    id: '01960000-0000-7000-0000-000000000c01',
    numeroInscricao: '2027-000001',
    curso: { ofertaCursoId: '01960000-0000-7000-0000-000000000d01', nome: 'Curso Fictício' },
    confirmadaEm: '2027-02-11T13:30:00+00:00',
  },
];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
  'access-control-expose-headers': 'link',
};
const TIPO_DO_PROCESSO = 'application/vnd.uniplus.processo-seletivo.v1+json';
const TIPO_DAS_CONFIRMACOES =
  'application/vnd.uniplus.manifestacao-de-interesse-da-chamada.v1+json';
const CAMINHO_DOS_PROCESSOS = /\/api\/selecao\/processos-seletivos(\?.*)?$/;
const CAMINHO_DAS_CONFIRMACOES = /\/chamadas\/\d+\/manifestacoes-de-interesse(\?.*)?$/;
const PAGINAS_DE_ERRO = 'https://unifesspa-edu-br.github.io/uniplus-developers/erros/';

export interface RecusaSimulada {
  readonly field: string;
  readonly code:
    | 'uniplus.selecao.manifestacao_de_interesse.prazo_iniciado_so_pode_ser_adiado'
    | 'uniplus.selecao.manifestacao_de_interesse.prazo_com_fim_nao_posterior';
  readonly message: string;
}

export interface ServidorDaManifestacao {
  /** Os corpos das gravações recebidas. */
  readonly gravacoes: unknown[];
  /** Com causas, a próxima gravação é recusada com elas. */
  recusas: readonly RecusaSimulada[];
}

async function responder(
  route: Route,
  status: number,
  corpo: unknown,
  tipo?: string,
): Promise<void> {
  await route.fulfill({
    status,
    headers: CORS,
    contentType: tipo,
    body: corpo === null ? '' : JSON.stringify(corpo),
  });
}

async function atender(
  page: Page,
  rota: RegExp,
  corpo: () => unknown,
  tipo: string,
): Promise<void> {
  await page.route(rota, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CORS })
      : responder(route, 200, corpo(), tipo),
  );
}

async function gravar(route: Route, servidor: ServidorDaManifestacao): Promise<void> {
  servidor.gravacoes.push(route.request().postDataJSON());
  const primeiraRecusa = servidor.recusas[0];
  if (!primeiraRecusa) return responder(route, 204, null);
  const recusa: ProblemDetails = {
    type: 'about:blank',
    title: 'Prazo recusado',
    status: 422,
    code: primeiraRecusa.code,
    traceId: '00000000000000000000000000000000',
    errors: servidor.recusas.map((item) => ({ ...item, type: PAGINAS_DE_ERRO + item.code })),
  };
  return responder(route, 422, recusa, 'application/problem+json');
}

async function atenderPrazo(page: Page, servidor: ServidorDaManifestacao): Promise<void> {
  await page.route(/\/prazo-da-manifestacao$/, async (route) => {
    const metodo = route.request().method();
    if (metodo === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (metodo === 'PUT') return gravar(route, servidor);
    return responder(
      route,
      200,
      PRAZO_GRAVADO,
      'application/vnd.uniplus.prazo-da-manifestacao-de-interesse.v1+json',
    );
  });
}

async function atenderProcesso(page: Page): Promise<void> {
  await atender(page, CAMINHO_DOS_PROCESSOS, () => [RESUMO], TIPO_DO_PROCESSO);
  await atender(
    page,
    new RegExp(`/api/selecao/processos-seletivos/${PROCESSO_ID}/snapshot-vigente$`),
    () => VERSAO_PUBLICADA,
    'application/vnd.uniplus.snapshot-vigente-processo-seletivo.v1+json',
  );
}

async function atenderPrevisaoDaFase(page: Page): Promise<void> {
  await atender(
    page,
    new RegExp(
      `/api/selecao/processos-seletivos/${PROCESSO_ID}/fases/${FASE_ID}/manifestacao-de-interesse$`,
    ),
    () => PREVISAO,
    'application/vnd.uniplus.manifestacao-de-interesse-da-fase.v1+json',
  );
}

export async function simularApi(page: Page): Promise<ServidorDaManifestacao> {
  const servidor: ServidorDaManifestacao = { gravacoes: [], recusas: [] };
  await atenderProcesso(page);
  await atenderPrevisaoDaFase(page);
  await atender(page, CAMINHO_DAS_CONFIRMACOES, () => CONFIRMACOES, TIPO_DAS_CONFIRMACOES);
  await atenderPrazo(page, servidor);
  return servidor;
}
