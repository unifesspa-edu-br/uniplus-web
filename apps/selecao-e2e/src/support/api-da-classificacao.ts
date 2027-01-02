import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  CalculoDaClassificacaoDoItem,
  DetalheDoCalculoDaClassificacao,
  PessoaDoCalculoDto,
  SituacaoDaClassificacaoDoItem,
  SituacaoNoCursoCodigo,
} from '@uniplus/shared-data/selecao';
import { CORS, problema } from './api-da-unidade-da-fase';
import { mockarCausasDaPendencia } from './vocabulario-das-causas';
import { mockarSituacoesNoCurso } from './vocabulario-das-situacoes';

export const PROCESSO_DA_CLASSIFICACAO = '01a0d640-0000-7000-8000-00000000c001';
export const ITEM_DA_CLASSIFICACAO = '01a0d640-0000-7000-8000-00000000c002';
const CALCULO = '01a0d640-0000-7000-8000-00000000c003';

const PROCESSO = `/api/selecao/processos-seletivos/${PROCESSO_DA_CLASSIFICACAO}`;
const ROTA_DOS_PREVISTOS = new RegExp(`${PROCESSO}/produtos-previstos(\\?.*)?$`);
const ROTA_DOS_CALCULOS = new RegExp(
  `${PROCESSO}/produtos-previstos/${ITEM_DA_CLASSIFICACAO}/calculos-da-classificacao(/[^?]*)?(\\?.*)?$`,
);

/** As causas com que o pedido de cálculo é recusado. */
export const CAUSAS_DA_RECUSA = [
  {
    code: 'uniplus.selecao.classificacao.inscricao_sem_modalidade',
    message: 'Há inscrição sem modalidade de concorrência.',
  },
  {
    code: 'uniplus.selecao.classificacao.nota_da_etapa_ausente',
    message: 'Há inscrição sem a nota de uma etapa.',
  },
] as const;

const PREVISTOS = {
  nomeDoProcesso: 'Processo seletivo de teste',
  fases: [
    {
      produtos: [
        {
          id: ITEM_DA_CLASSIFICACAO,
          tipoCodigo: 'RESULTADO_PRELIMINAR',
          tipoNome: 'Resultado preliminar',
          papel: { codigo: 'PRELIMINAR', rotulo: 'Preliminar' },
          ciclo: 1,
          decideClassificacao: true,
        },
      ],
      etapas: [],
    },
  ],
  etapasSemFase: [],
};

const MODALIDADE = {
  codigo: 'AC',
  nome: 'Ampla concorrência',
  vagas: 20,
  preenchidas: 18,
  vagasOcupadasPorOutraModalidade: 0,
  pessoasEmVagaDeOutraModalidade: 0,
  semCandidato: 2,
  emDisputa: 0,
  naoCalculadas: 0,
  pessoasNaListaDeEspera: 7,
};

const CALCULADO: CalculoDaClassificacaoDoItem = {
  id: CALCULO,
  cicloDoItem: 1,
  numeroDoCalculo: 1,
  situacao: { codigo: 'CONCLUIDO', rotulo: 'Concluído' },
  calculadoEm: '2027-01-22T13:05:00Z',
  calculadoPorNome: 'Betina',
  vigente: true,
} as CalculoDaClassificacaoDoItem;

const DETALHE = {
  ...CALCULADO,
  podeVerNome: true,
  podeVerModalidade: true,
  totais: {
    inscricoes: 30,
    comVaga: 18,
    emListaDeEspera: 7,
    eliminadas: 5,
    vagasSemCandidato: 2,
    vagasSemDecisao: 0,
    cursosInterrompidosPorEmpate: 0,
  },
  cursos: [
    {
      ofertaCursoOrigemId: '01a0d640-0000-7000-8000-00000000c004',
      nome: 'Medicina',
      situacao: { codigo: 'CONCLUIDA', rotulo: 'Concluída' },
      vagas: 20,
      preenchidas: 18,
      remanejadas: 0,
      semCandidato: 2,
      emDisputa: 0,
      naoCalculadas: 0,
      pessoasNaListaDeEspera: 7,
      empatesSemCriterio: 0,
      modalidades: [MODALIDADE],
    },
  ],
} as DetalheDoCalculoDaClassificacao;

const AC = { codigo: 'AC', nome: 'Ampla concorrência' };

/** Pessoa fictícia dos casos preparados para a conferência da classificação. */
const PESSOAS: readonly PessoaDoCalculoDto[] = [
  {
    inscricaoId: '01a0d640-0000-7000-8000-00000000c005',
    numeroInscricao: '2027-000005',
    nome: 'Marta',
    opcao: 1,
    eliminada: false,
    posicao: 1,
    notaFinal: 740,
    notaSemAcrescimo: 740,
    acrescimoAplicado: false,
    situacao: {
      codigo:
        'CLASSIFICADA' satisfies `${SituacaoNoCursoCodigo}` as SituacaoNoCursoCodigo.CLASSIFICADA,
      rotulo: 'Classificada',
    },
    modalidades: [AC],
    vaga: { modalidadeDaVaga: AC, modalidadeUtilizada: AC, remanejada: false },
    colocacoesNaListaDeEspera: [],
    desempate: null,
    empateSemCriterio: null,
    causasDaEliminacao: [],
  },
  {
    inscricaoId: '01a0d640-0000-7000-8000-00000000c006',
    numeroInscricao: '2027-000030',
    nome: 'Caio',
    opcao: 1,
    eliminada: true,
    posicao: null,
    notaFinal: null,
    notaSemAcrescimo: null,
    acrescimoAplicado: null,
    situacao: {
      codigo: 'ELIMINADA' satisfies `${SituacaoNoCursoCodigo}` as SituacaoNoCursoCodigo.ELIMINADA,
      rotulo: 'Eliminada',
    },
    modalidades: [AC],
    vaga: null,
    colocacoesNaListaDeEspera: [],
    desempate: null,
    empateSemCriterio: null,
    causasDaEliminacao: [],
  },
];

/** A consulta omite de quem não vê modalidade tudo o que a revelaria. */
function semOsDadosDeModalidade(pessoa: PessoaDoCalculoDto): Partial<PessoaDoCalculoDto> {
  const revelam: readonly string[] = [
    'situacao',
    'modalidades',
    'vaga',
    'colocacoesNaListaDeEspera',
    'desempate',
  ];
  return Object.fromEntries(Object.entries(pessoa).filter(([campo]) => !revelam.includes(campo)));
}

/** A simulação atende o filtro por situação, como a consulta. */
function pessoasDaSituacao(situacao: string | null, servidor: ServidorDaClassificacao): unknown {
  const pessoas = PESSOAS.filter((p) => situacao === null || p.situacao?.codigo === situacao);
  return servidor.semModalidade ? pessoas.map(semOsDadosDeModalidade) : pessoas;
}

const NOTAS = [{ area: { codigo: 'REDACAO', rotulo: 'Redação' }, nota: 740, presente: true }];

const EDICAO_USADA = {
  edicao: '2026',
  situacao: { codigo: 'VALIDA', rotulo: 'Válida' },
  valor: 740,
  valorSemAcrescimo: 740,
  notasDasAreas: NOTAS,
  usada: true,
  motivoDaEscolha: { codigo: 'SO_UMA_EDICAO_VALIDA', rotulo: 'Única edição válida' },
  areaDoDesempate: null,
  zeroPorAusencia: false,
  causas: [],
};

function detalheDaPessoa(id: string): unknown {
  return { ...PESSOAS.find((p) => p.inscricaoId === id), edicoes: [EDICAO_USADA] };
}

function situacao(calculado: boolean): SituacaoDaClassificacaoDoItem {
  return {
    situacao: calculado
      ? { codigo: 'CALCULADA', rotulo: 'Classificação calculada' }
      : { codigo: 'NAO_CALCULADA', rotulo: 'Classificação ainda não calculada' },
    calculoId: calculado ? CALCULO : null,
    desatualizado: calculado ? false : null,
    motivo: null,
    causas: [],
    conferidoEm: '2027-01-23T11:00:00Z',
  } as SituacaoDaClassificacaoDoItem;
}

/** O que o servidor simulado guarda e o que a tela lhe enviou. */
export interface ServidorDaClassificacao {
  /** Com `true`, o pedido de cálculo é recusado com as causas. */
  readonly recusa: boolean;
  /** Com `true`, a conta não vê modalidade, situação detalhada, vaga, espera nem desempate. */
  semModalidade: boolean;
  calculado: boolean;
  readonly chavesDosPedidos: string[];
}

export function novoServidorDaClassificacao(recusa = false): ServidorDaClassificacao {
  return { recusa, semModalidade: false, calculado: false, chavesDosPedidos: [] };
}

function json(corpo: unknown, status = 200, tipo = 'application/json') {
  return { status, headers: CORS, contentType: tipo, body: JSON.stringify(corpo) };
}

async function pedirOCalculo(route: Route, servidor: ServidorDaClassificacao): Promise<void> {
  servidor.chavesDosPedidos.push(route.request().headers()['idempotency-key'] ?? '');
  if (servidor.recusa) {
    const recusa = problema(
      422,
      CAUSAS_DA_RECUSA[0].code,
      'Não é possível calcular a classificação',
      CAUSAS_DA_RECUSA,
    );
    return route.fulfill(json(recusa, 422, 'application/problem+json'));
  }
  servidor.calculado = true;
  return route.fulfill(json(DETALHE, 201));
}

function leituraDosCalculos(
  { pathname: caminho, searchParams }: URL,
  servidor: ServidorDaClassificacao,
): unknown {
  const { calculado, semModalidade } = servidor;
  if (caminho.endsWith('/decisoes-de-recurso-por-aplicar')) return [];
  if (caminho.endsWith('/situacao')) return situacao(calculado);
  if (caminho.endsWith('/pessoas'))
    return pessoasDaSituacao(searchParams.get('situacao'), servidor);
  const inscricao = caminho.split('/pessoas/')[1];
  if (inscricao) return detalheDaPessoa(inscricao);
  if (caminho.endsWith(`/${CALCULO}`)) return { ...DETALHE, podeVerModalidade: !semModalidade };
  return calculado ? [CALCULADO] : [];
}

async function atenderOsCalculos(route: Route, servidor: ServidorDaClassificacao) {
  const metodo = route.request().method();
  if (metodo === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  if (metodo === 'POST') return pedirOCalculo(route, servidor);
  const endereco = new URL(route.request().url());
  return route.fulfill(json(leituraDosCalculos(endereco, servidor)));
}

const atenderOsPrevistos = (route: Route) =>
  route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: CORS })
    : route.fulfill(json(PREVISTOS));

/** A API da classificação de um item, para quem consulta e calcula. */
export async function mockarApiDaClassificacao(
  page: Page,
  servidor: ServidorDaClassificacao,
): Promise<void> {
  await mockPermissoesEfetivas(page, [
    'selecao:classificacao:consultar',
    'selecao:classificacao:calcular',
  ]);
  await mockarCausasDaPendencia(page);
  await mockarSituacoesNoCurso(page);
  await page.route(ROTA_DOS_PREVISTOS, atenderOsPrevistos);
  await page.route(ROTA_DOS_CALCULOS, (route) => atenderOsCalculos(route, servidor));
}
