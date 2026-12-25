import type { Page, Request, Route } from '@playwright/test';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type {
  ChamadaDetalhadaDto,
  ChamadaPublicadaDto,
  ConvocacaoDaChamadaDto,
  ConvocadosDaPropostaDto,
  PropostaDaChamadaDto,
} from '@uniplus/shared-data/ingresso';
import type { SnapshotVigenteDto } from '@uniplus/shared-data/selecao';

export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
export const FASE_ID = '01960000-0000-7000-0000-0000000005f1';
const CHAMADA_ID = '01960000-0000-7000-0000-0000000005c1';

export const ENDERECO_DA_FASE = `/chamadas/${PROCESSO_ID}/MATRICULA`;
export const ENDERECO_DO_DETALHE = `${ENDERECO_DA_FASE}/${CHAMADA_ID}`;

const PROCESSOS = '/api/selecao/processos-seletivos';
const CHAMADAS = `/api/ingresso/processos-seletivos/${PROCESSO_ID}/fases/${FASE_ID}/chamadas`;
const CONVOCACOES = `${CHAMADAS}/${CHAMADA_ID}/convocacoes`;
export const PRORROGACOES = `${CHAMADAS}/${CHAMADA_ID}/prorrogacoes`;

const PROCESSO = {
  id: PROCESSO_ID,
  nome: 'PSR 2027',
  situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
};

const ETAPA_ID = '01960000-0000-7000-0000-0000000005e1';

const AVISOS_SOBRE_AS_BANCAS = {
  analisesSemBancaPrevista: [],
  analisesSemBancaPronta: [{ etapaId: ETAPA_ID, rotulo: 'Heteroidentificação' }],
};

const VERSAO_PUBLICADA: JsonDaApi<SnapshotVigenteDto> = {
  snapshotPublicacaoId: '01960000-0000-7000-0000-00000000b001',
  atoId: '01960000-0000-7000-0000-00000000b002',
  schemaVersion: '1.0',
  algoritmoHash: 'SHA-256',
  hashConfiguracao: 'a'.repeat(64),
  hashEdital: 'b'.repeat(64),
  configuracao: {
    nome: PROCESSO.nome,
    cronogramaFases: {
      fases: [
        {
          id: FASE_ID,
          chave: 'MATRICULA',
          codigo: 'MATRICULA',
          tipoFaseNome: 'Matrícula',
          organizadaEmChamadas: true,
          inicio: '2027-01-29T11:00:00Z',
          fim: '2027-02-02T21:00:00Z',
        },
      ],
    },
    etapas: [{ id: ETAPA_ID, nome: 'Entrevista' }],
  },
};

const CHAMADA: JsonDaApi<ChamadaDetalhadaDto> = {
  id: CHAMADA_ID,
  numero: 1,
  dataPublicacao: '2027-01-28T15:00:00Z',
  inicioDoEnvio: '2027-01-29T11:00:00Z',
  fimDoEnvio: '2027-02-04T21:00:00Z',
  totalDeConvocados: 2,
  adiamentos: [
    {
      fimAnterior: '2027-02-02T21:00:00Z',
      fimNovo: '2027-02-04T21:00:00Z',
      motivo: 'Falta de energia no campus',
      adiadoEm: '2027-02-01T12:00:00Z',
    },
  ],
};

const MEDICINA = {
  ofertaCursoId: '01960000-0000-7000-0000-00000000aaa1',
  codigo: 'MED',
  nome: 'Medicina (Bacharelado) — Faculdade de Medicina',
};

const PRORROGADA = {
  chamadaId: CHAMADA_ID,
  numero: 1,
  fimAnterior: '2027-02-04T21:00:00Z',
  fimDoEnvio: '2027-02-06T21:00:00Z',
  prorrogadaEm: '2027-02-03T12:00:00Z',
};

const PUBLICADA: JsonDaApi<ChamadaPublicadaDto> = {
  id: CHAMADA_ID,
  numero: 2,
  versaoConfiguracaoId: '01960000-0000-7000-0000-0000000005b1',
  dataPublicacao: '2027-01-28T15:00:00Z',
  inicioDoEnvio: '2027-01-29T11:00:00Z',
  fimDoEnvio: '2027-02-02T21:00:00Z',
  totalDeConvocados: 30,
  avisosSobreAsBancas: AVISOS_SOBRE_AS_BANCAS,
};

const PROPOSTA: JsonDaApi<PropostaDaChamadaDto> = {
  numero: 2,
  atoDaClassificacaoId: '01960000-0000-7000-0000-0000000005a1',
  versaoConfiguracaoId: '01960000-0000-7000-0000-0000000005b1',
  resumoDaProposta: 'resumo-de-teste',
  totalDeConvocados: 30,
  avisosSobreAsBancas: AVISOS_SOBRE_AS_BANCAS,
  cursos: [
    {
      curso: {
        ...MEDICINA,
        grau: 'Bacharelado',
        unidadeOfertante: 'Faculdade de Medicina',
        cidade: 'Marabá',
        regimeDeTurno: 'Integral',
      },
      vagasOfertadas: 40,
      vagasSemCandidato: 10,
      convocados: [
        { modalidadeCodigo: 'AC', modalidadeNome: 'Ampla concorrência', quantidade: 30 },
      ],
    },
  ],
};

/** Pessoa fictícia. */
const CONVOCADOS_DA_PROPOSTA: JsonDaApi<ConvocadosDaPropostaDto> = {
  resumoDaProposta: 'resumo-de-teste',
  convocados: [
    {
      numeroInscricao: '2027-000101',
      nome: 'Helena de Teste da Silva Albuquerque',
      cpfMascarado: '***.999.999-**',
      notaFinal: '800.50',
      ordemDeClassificacao: 3,
      ordemDePreenchimento: 1,
      modalidadeDaConvocacao: { codigo: 'LB_PPI', nome: 'Pretos, pardos e indígenas' },
      modalidadeDaVaga: { codigo: 'LB_Q', nome: 'Quilombolas' },
      modalidadesConcorridas: [
        { codigo: 'AC', nome: 'Ampla concorrência' },
        { codigo: 'LB_PPI', nome: 'Pretos, pardos e indígenas' },
      ],
      tipo: { codigo: 'VAGA', rotulo: 'Vaga' },
      solicitouFada: false,
    },
  ],
};

/** A chamada como a API a devolve depois do adiamento que o teste faz. */
const CHAMADA_ADIADA: JsonDaApi<ChamadaDetalhadaDto> = {
  ...CHAMADA,
  fimDoEnvio: '2027-02-06T21:00:00Z',
  adiamentos: [
    ...CHAMADA.adiamentos,
    {
      fimAnterior: '2027-02-04T21:00:00Z',
      fimNovo: '2027-02-06T21:00:00Z',
      motivo: 'Chuva forte no campus',
      adiadoEm: '2027-02-03T12:00:00Z',
    },
  ],
};

function convocacao(posicao: number): JsonDaApi<ConvocacaoDaChamadaDto> {
  return {
    id: `01960000-0000-7000-0000-00000000070${posicao}`,
    numeroInscricao: `2027-00010${posicao}`,
    curso: MEDICINA,
    modalidadeCodigo: 'AC',
    modalidadeNome: 'Ampla concorrência',
    posicao,
    tipo: { codigo: 'VAGA', rotulo: 'Vaga' },
    situacao: { codigo: 'PENDENTE', rotulo: 'Pendente' },
  };
}

interface Resposta {
  readonly tipo: string;
  readonly corpo: unknown;
  readonly proxima?: string;
  readonly anterior?: string;
}

function paginaDeConvocados(url: URL): Resposta {
  const segunda = url.searchParams.get('cursor') === 'p2';
  return {
    tipo: 'convocacao-da-chamada',
    corpo: [convocacao(segunda ? 2 : 1)],
    proxima: segunda ? undefined : `${url.origin}${CONVOCACOES}?cursor=p2&direction=next`,
    anterior: segunda ? `${url.origin}${CONVOCACOES}?cursor=p1&direction=prev` : undefined,
  };
}

function propostaDoNumero(url: URL): Resposta {
  const numero = Number(url.searchParams.get('numero'));
  return { tipo: 'proposta-de-chamada', corpo: { ...PROPOSTA, numero } };
}

function rotasDaProposta(url: URL): Readonly<Record<string, () => Resposta>> {
  return {
    [`${CHAMADAS}/proposta`]: () => propostaDoNumero(url),
    [`${CHAMADAS}/proposta/convocados`]: () => ({
      tipo: 'convocados-da-proposta',
      corpo: CONVOCADOS_DA_PROPOSTA,
    }),
  };
}

function rotasDosProcessos(): Readonly<Record<string, () => Resposta>> {
  return {
    [PROCESSOS]: () => ({ tipo: 'processo-seletivo', corpo: [PROCESSO] }),
    [`${PROCESSOS}/${PROCESSO_ID}/snapshot-vigente`]: () => ({
      tipo: 'snapshot-vigente-processo-seletivo',
      corpo: VERSAO_PUBLICADA,
    }),
  };
}

function respostaDe(url: URL, adiada = false): Resposta | null {
  const rotas: Readonly<Record<string, () => Resposta>> = {
    ...rotasDosProcessos(),
    [CHAMADAS]: () => ({ tipo: 'chamada-da-fase', corpo: [CHAMADA] }),
    ...rotasDaProposta(url),
    [`${CHAMADAS}/${CHAMADA_ID}`]: () => ({
      tipo: 'chamada-detalhada',
      corpo: adiada ? CHAMADA_ADIADA : CHAMADA,
    }),
    [CONVOCACOES]: () => paginaDeConvocados(url),
    [PRORROGACOES]: () => ({ tipo: 'prorrogacao-da-chamada', corpo: PRORROGADA }),
  };
  return rotas[url.pathname]?.() ?? null;
}

/** A publicação usa o mesmo endereço da lista de chamadas. */
function respostaDaPublicacao(url: URL, metodo: string): Resposta | null {
  const publica = metodo === 'POST' && url.pathname === CHAMADAS;
  return publica ? { tipo: 'chamada', corpo: PUBLICADA } : null;
}

function linksDaPagina({ proxima, anterior }: Resposta): Record<string, string> {
  const links = [
    proxima && `<${proxima}>; rel="next"`,
    anterior && `<${anterior}>; rel="prev"`,
  ].filter(Boolean);
  return links.length > 0 ? { link: links.join(', ') } : {};
}

function cabecalhosDeOrigem(pedido: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': pedido.headers()['access-control-request-headers'] ?? '*',
    'access-control-expose-headers': 'Link',
  };
}

async function responder(route: Route, adiada: boolean): Promise<void> {
  const pedido = route.request();
  const headers = cabecalhosDeOrigem(pedido);
  if (pedido.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  const url = new URL(pedido.url());
  const resposta = respostaDaPublicacao(url, pedido.method()) ?? respostaDe(url, adiada);
  if (resposta === null) return route.fulfill({ status: 404, headers });
  await route.fulfill({
    status: pedido.method() === 'POST' ? 201 : 200,
    headers: { ...headers, ...linksDaPagina(resposta) },
    contentType: `application/vnd.uniplus.${resposta.tipo}.v1+json`,
    body: JSON.stringify(resposta.corpo),
  });
}

/** Responde às leituras, à publicação e ao adiamento; o resto segue para os serviços no ar. */
export async function simularApiDasChamadas(page: Page): Promise<void> {
  let adiada = false;
  await page.route(
    (url) => respostaDe(url) !== null,
    async (route) => {
      adiada ||= route.request().url().endsWith(PRORROGACOES);
      await responder(route, adiada);
    },
  );
}
