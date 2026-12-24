import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  CalculoDaClassificacaoDoItem,
  DetalheDoCalculoDaClassificacao,
  SituacaoDaClassificacaoDoItem,
} from '@uniplus/shared-data/selecao';
import { CORS, problema } from './api-da-unidade-da-fase';
import { mockarCausasDaPendencia } from './vocabulario-das-causas';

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
  calculado: boolean;
  readonly chavesDosPedidos: string[];
}

export function novoServidorDaClassificacao(recusa = false): ServidorDaClassificacao {
  return { recusa, calculado: false, chavesDosPedidos: [] };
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
  { pathname: caminho }: URL,
  { calculado }: ServidorDaClassificacao,
): unknown {
  if (caminho.endsWith('/situacao')) return situacao(calculado);
  if (caminho.endsWith(`/${CALCULO}`)) return DETALHE;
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
  await page.route(ROTA_DOS_PREVISTOS, atenderOsPrevistos);
  await page.route(ROTA_DOS_CALCULOS, (route) => atenderOsCalculos(route, servidor));
}
