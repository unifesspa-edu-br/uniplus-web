import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  DocumentoDoResultadoDto,
  ExigenciaDoCalculoCodigo,
  ImpedimentosDaPublicacaoDto,
  SituacaoDoDocumentoDoResultadoCodigo,
} from '@uniplus/shared-data/selecao';
import { mockarTiposAto } from './api-da-revisao';
import { isolarDaApi } from './isolar-da-api';
import { instalarPreferencia, temaDoProject } from './tema';

type Exigencia = `${ExigenciaDoCalculoCodigo}`;
type Situacao = `${SituacaoDoDocumentoDoResultadoCodigo}`;
type Arquivo = DocumentoDoResultadoDto['arquivos'][number];

const ANEXO_DA_CLASSIFICACAO: Arquivo['anexo'] = {
  codigo: 'CLASSIFICACAO' as Arquivo['anexo']['codigo'],
  rotulo: 'Anexo I – Classificação',
};

const exigencia = (codigo: Exigencia, rotulo: string) => ({
  codigo: codigo as ExigenciaDoCalculoCodigo,
  rotulo,
});
const situacao = (codigo: Situacao, rotulo: string) => ({
  codigo: codigo as SituacaoDoDocumentoDoResultadoCodigo,
  rotulo,
});

const PROCESSO = '019fa500-0000-7000-8000-000000000001';
const ITEM = '019fa500-0000-7000-8000-000000000002';
const DOCUMENTO = '019fa500-0000-7000-8000-000000000003';
export const ROTA_DA_TELA = `/processo-seletivo/${PROCESSO}/publicacoes/${ITEM}/resultado`;

export const DO_PROCESSO = `/api/selecao/processos-seletivos/${PROCESSO}`;
export const DO_ITEM = `${DO_PROCESSO}/produtos-previstos/${ITEM}`;
export const DO_DOCUMENTO = `${DO_ITEM}/documentos-do-resultado/${DOCUMENTO}`;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
};

const PERMISSOES = [
  'selecao:documentos-da-fase:publicar',
  'selecao:processos:publicar',
  'selecao:processos:configurar',
];

export const FASE = '019fa500-0000-7000-8000-000000000004';

export const PREVISTOS = {
  fases: [
    {
      id: FASE,
      unidadeResponsavel: null,
      temPermissaoParaPublicar: true,
      produtos: [
        {
          id: ITEM,
          tipoNome: 'Resultado preliminar',
          tipoCodigo: 'RP',
          papel: null,
          ato: null,
          correcoes: [],
          podePublicar: true,
          publicadoComCalculo: null,
        },
      ],
      etapas: [],
    },
  ],
  etapasSemFase: [],
  politicaDeDivulgacao: { camposPublicos: [], justificativa: null },
};

const CONFERENCIA: ImpedimentosDaPublicacaoDto = {
  contaPodeAbrirArquivos: true,
  exigencia: exigencia('CALCULO_EXIGIDO', 'O resultado publicado é o do cálculo'),
  causas: [],
  calculoId: 'calculo-de-teste',
  documento: null,
  impedimentosDaPrimeiraPublicacao: [
    { codigo: 'documento_nao_gerado', mensagem: 'O documento do resultado não foi gerado.' },
  ],
  conferidoEm: '2027-01-26T09:05:00Z',
};

export const SEM_CALCULO: ImpedimentosDaPublicacaoDto = {
  ...CONFERENCIA,
  exigencia: exigencia('SEM_CALCULO_NO_SISTEMA', 'O sistema não calcula este resultado'),
  causas: [{ codigo: 'regra', mensagem: 'A regra deste processo não tem cálculo.' }],
  calculoId: null,
  impedimentosDaPrimeiraPublicacao: [],
};

export const CONFIGURACAO_INCOMPLETA: ImpedimentosDaPublicacaoDto = {
  ...CONFERENCIA,
  exigencia: exigencia('CONFIGURACAO_INCOMPLETA', 'A configuração do processo está incompleta'),
  causas: [{ codigo: 'fase', mensagem: 'Nenhuma fase diz como o resultado é calculado.' }],
  calculoId: null,
};

export const ARQUIVOS_GERADOS = [
  'anexo-i-classificacao-geral-por-curso-e-modalidade-de-concorrencia.pdf',
  'anexo-i-classificacao-geral-por-curso-e-modalidade-parte-2.pdf',
] as const;

const ARMAZENAMENTO = 'https://armazenamento.exemplo';
const acessoDo = (parte: number) =>
  `${DO_ITEM}/documentos-do-resultado/${DOCUMENTO}/arquivos/arquivo-${parte}/acesso`;

/** Fora de ordem e com a posição pulando números, como a lista da fase pode vir. */
const ASSINANTES = [
  { posicao: 4, nome: 'Diogo Teste' },
  { posicao: 2, nome: 'Marlene Teste' },
];

const DOCUMENTO_EM_GERACAO: DocumentoDoResultadoDto = {
  id: DOCUMENTO,
  calculoId: 'calculo-de-teste',
  situacao: situacao('EM_GERACAO', 'Em geração'),
  falha: null,
  pedidoEm: '2027-01-26T09:00:00Z',
  geradoEm: null,
  arquivos: [],
  assinantes: [],
  contaPodeAbrirArquivos: true,
};

export const documentoPronto = () => ({
  ...DOCUMENTO_EM_GERACAO,
  situacao: situacao('PRONTO', 'Pronto'),
  geradoEm: '2027-01-26T09:01:00Z',
  arquivos: ARQUIVOS_GERADOS.map((nome, indice) => arquivo(nome, indice + 1)),
  assinantes: ASSINANTES,
});

function arquivo(nome: string, parte: number): Arquivo {
  return {
    id: `arquivo-${parte}`,
    nome,
    anexo: ANEXO_DA_CLASSIFICACAO,
    parte,
    totalDePartes: ARQUIVOS_GERADOS.length,
    tamanhoEmBytes: 2048,
    formato: { codigo: 'PDF' as Arquivo['formato']['codigo'], rotulo: 'PDF' },
    assinado: null,
    assinadoConfirmado: null,
    colunas: [],
  };
}

const conferenciaComDocumentoPronto = (): ImpedimentosDaPublicacaoDto => ({
  ...CONFERENCIA,
  documento: { id: DOCUMENTO, situacao: documentoPronto().situacao, atual: true },
  impedimentosDaPrimeiraPublicacao: [],
});

export const DOCUMENTO_PRONTO = conferenciaComDocumentoPronto();
export const SEM_PERMISSAO_DE_BAIXAR: ImpedimentosDaPublicacaoDto = {
  ...DOCUMENTO_PRONTO,
  contaPodeAbrirArquivos: false,
};

/** O que a tela pediu à API: as chaves dos pedidos de geração. */
export interface PedidosDaTela {
  readonly chavesDeGeracao: string[];
}

export async function responder(route: Route, corpo: unknown, status = 200): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS });
    return;
  }
  // A API devolve a recusa como problem+json; com outro tipo, a tela a trata como falta de resposta.
  const contentType = status >= 400 ? 'application/problem+json' : 'application/json';
  await route.fulfill({ status, headers: CORS, contentType, json: corpo });
}

export async function rotear(page: Page, caminho: string, atender: (r: Route) => Promise<void>) {
  await page.route(new RegExp(`${caminho}(\\?.*)?$`), atender);
}

async function simularGeracao(page: Page, pedidos: PedidosDaTela): Promise<void> {
  await rotear(page, `${DO_ITEM}/documentos-do-resultado`, async (route) => {
    const chave = route.request().headers()['idempotency-key'];
    if (chave !== undefined) pedidos.chavesDeGeracao.push(chave);
    await responder(route, DOCUMENTO_EM_GERACAO, 202);
  });
  await rotear(page, `${DO_ITEM}/documentos-do-resultado/${DOCUMENTO}`, (route) =>
    responder(route, documentoPronto()),
  );
}

async function simularLeituras(
  page: Page,
  conferencia: ImpedimentosDaPublicacaoDto,
  pedidos: PedidosDaTela,
): Promise<void> {
  await rotear(page, `${DO_PROCESSO}/produtos-previstos`, (r) => responder(r, PREVISTOS));
  await rotear(page, '/api/selecao/campos-divulgacao', (r) => responder(r, []));
  await rotear(page, `${DO_ITEM}/impedimentos-da-publicacao`, (route) => {
    const gerado = pedidos.chavesDeGeracao.length > 0;
    return responder(route, gerado ? conferenciaComDocumentoPronto() : conferencia);
  });
}

async function simularArquivo(page: Page, nome: string, parte: number): Promise<void> {
  const url = `${ARMAZENAMENTO}/${nome}`;
  await rotear(page, acessoDo(parte), (route) =>
    responder(route, { url, expiraEm: '2027-01-26T09:20:00Z' }),
  );
  await page.route(url, (route) =>
    route.fulfill({
      contentType: 'application/pdf',
      headers: { 'content-disposition': `attachment; filename="${nome}"` },
      body: '%PDF-1.4',
    }),
  );
}

async function simularArquivos(page: Page): Promise<void> {
  for (const [indice, nome] of ARQUIVOS_GERADOS.entries()) {
    await simularArquivo(page, nome, indice + 1);
  }
}

const ARQUIVO_APAGADO = {
  type: 'about:blank',
  title: 'O arquivo não está mais disponível',
  status: 422,
  code: 'uniplus.selecao.documento_do_resultado.arquivo_apagado',
  traceId: 'teste',
};

/** O próximo pedido de acesso ao arquivo é recusado; os seguintes voltam a ser atendidos. */
export async function recusarUmaVez(page: Page, parte: number): Promise<void> {
  let recusou = false;
  await rotear(page, acessoDo(parte), async (route) => {
    if (recusou || route.request().method() === 'OPTIONS') return route.fallback();
    recusou = true;
    const headers = { ...CORS, 'content-type': 'application/problem+json' };
    await route.fulfill({ status: 422, headers, body: JSON.stringify(ARQUIVO_APAGADO) });
  });
}

async function prepararTela(page: Page, nomeDoProject: string): Promise<void> {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, PERMISSOES);
  await mockarTiposAto(page);
  await instalarPreferencia(page, temaDoProject(nomeDoProject));
}

/** Abre a tela do resultado de um item, com a API simulada a partir da conferência dada. */
export async function abrirResultado(
  page: Page,
  nomeDoProject: string,
  conferencia: ImpedimentosDaPublicacaoDto = CONFERENCIA,
): Promise<PedidosDaTela> {
  const pedidos: PedidosDaTela = { chavesDeGeracao: [] };
  await prepararTela(page, nomeDoProject);
  await simularLeituras(page, conferencia, pedidos);
  await simularGeracao(page, pedidos);
  await simularArquivos(page);
  await page.goto(ROTA_DA_TELA);
  return pedidos;
}
