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

const DO_PROCESSO = `/api/selecao/processos-seletivos/${PROCESSO}`;
const DO_ITEM = `${DO_PROCESSO}/produtos-previstos/${ITEM}`;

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

const PREVISTOS = {
  fases: [
    {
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

const NOME_LONGO = 'anexo-i-classificacao-geral-por-curso-e-modalidade-de-concorrencia.pdf';

const DOCUMENTO_EM_GERACAO: DocumentoDoResultadoDto = {
  id: DOCUMENTO,
  calculoId: 'calculo-de-teste',
  situacao: situacao('EM_GERACAO', 'Em geração'),
  falha: null,
  pedidoEm: '2027-01-26T09:00:00Z',
  geradoEm: null,
  arquivos: [],
};

const documentoPronto = (): DocumentoDoResultadoDto => ({
  ...DOCUMENTO_EM_GERACAO,
  situacao: situacao('PRONTO', 'Pronto'),
  geradoEm: '2027-01-26T09:01:00Z',
  arquivos: [arquivo()],
});

function arquivo(): Arquivo {
  return {
    id: 'arquivo-de-teste',
    nome: NOME_LONGO,
    anexo: {
      codigo: 'CLASSIFICACAO' as Arquivo['anexo']['codigo'],
      rotulo: 'Anexo I – Classificação',
    },
    parte: 1,
    totalDePartes: 2,
    tamanhoEmBytes: 2048,
  };
}

const conferenciaComDocumentoPronto = (): ImpedimentosDaPublicacaoDto => ({
  ...CONFERENCIA,
  documento: { id: DOCUMENTO, situacao: documentoPronto().situacao, atual: true },
  impedimentosDaPrimeiraPublicacao: [],
});

/** O que a tela pediu à API: as chaves dos pedidos de geração e os envios de publicação. */
export interface PedidosDaTela {
  readonly chavesDeGeracao: string[];
  readonly publicacoes: string[];
}

async function responder(route: Route, corpo: unknown, status = 200): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS });
    return;
  }
  await route.fulfill({ status, headers: CORS, json: corpo });
}

async function rotear(page: Page, caminho: string, atender: (r: Route) => Promise<void>) {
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

function registrarPublicacoes(page: Page, pedidos: PedidosDaTela): void {
  page.on('request', (request) => {
    const caminho = new URL(request.url()).pathname;
    if (request.method() === 'POST' && caminho.endsWith('/publicacoes')) {
      pedidos.publicacoes.push(caminho);
    }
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
  const pedidos: PedidosDaTela = { chavesDeGeracao: [], publicacoes: [] };
  await prepararTela(page, nomeDoProject);
  await simularLeituras(page, conferencia, pedidos);
  await simularGeracao(page, pedidos);
  registrarPublicacoes(page, pedidos);
  await page.goto(ROTA_DA_TELA);
  return pedidos;
}
