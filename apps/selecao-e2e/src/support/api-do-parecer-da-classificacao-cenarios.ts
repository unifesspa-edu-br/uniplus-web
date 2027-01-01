import type { Page } from '@playwright/test';
import type { InscricaoComParecerDto, SituacaoDosPareceresDto } from '@uniplus/shared-data/selecao';
import { CORS } from './api-da-unidade-da-fase';
import {
  INSCRICOES,
  mockarParecerDaClassificacao,
  type SimulacaoDoParecer,
} from './api-do-parecer-da-classificacao';
import { responderCom } from './responder';

const CABECALHOS = { ...CORS, 'access-control-expose-headers': 'X-Total-Count, Link' };
const ROTA_DA_LISTA = /\/pareceres-da-classificacao(?:\?.*)?$/;

const SITUACAO_DO_EMPATE: SituacaoDosPareceresDto = {
  produtoId: '00000000-0000-4000-8000-0000000000a1',
  nome: 'Resultado preliminar',
  situacao: {
    codigo: 'INTERROMPIDA_POR_EMPATE',
    rotulo: 'Classificação interrompida por empate na última vaga',
  },
  calculo: {
    id: '00000000-0000-4000-8000-0000000000c1',
    numeroDoCalculo: 1,
    calculadoEm: '2026-12-23T12:00:00Z',
  },
  resultadoPublicado: false,
  aceitaParecer: false,
  motivoDeNaoAceitar: {
    codigo: 'uniplus.selecao.classificacao.calculo_nao_chegou_ao_fim',
    mensagem: 'Há 1 curso(s) com empate sem decisão na última vaga e 3 vaga(s) não calculada(s).',
  },
  aceitaApontamento: true,
  motivoDeNaoAceitarApontamento: null,
  totais: { inscricoes: 2, comParecerQueVale: 0, semParecer: 2, parecerDeixouDeValer: 0 },
  gruposDeCausas: [],
  motivos: [
    {
      motivoId: '00000000-0000-4000-8000-0000000000d1',
      codigo: 'FAVORAVEL',
      descricao: 'Cálculo confere',
      sentido: { codigo: 'FAVORAVEL', rotulo: 'favorável' },
    },
  ],
};

const CURSO_COM_EMPATE: InscricaoComParecerDto['cursos'][number] = {
  ofertaCursoOrigemId: '00000000-0000-4000-8000-0000000000f1',
  opcao: 1,
  nome: 'Física',
  eliminada: false,
  posicao: null,
  notaFinal: null,
  notaSemAcrescimo: null,
  acrescimoAplicado: null,
  empateSemCriterio: 1,
  causas: [],
};

const DADOS_DA_PESSOA: Omit<InscricaoComParecerDto, 'inscricaoId' | 'numeroInscricao' | 'nome'> = {
  sentido: { codigo: 'FAVORAVEL', rotulo: 'favorável' },
  grupoDeCausas: null,
  causas: [],
  cursos: [CURSO_COM_EMPATE],
  parecer: null,
};

function pessoaDoEmpate(
  inscricaoId: string,
  numeroInscricao: string,
  nome: string,
): InscricaoComParecerDto {
  return { ...DADOS_DA_PESSOA, inscricaoId, numeroInscricao, nome };
}

const INSCRICOES_DO_EMPATE: readonly InscricaoComParecerDto[] = [
  pessoaDoEmpate('00000000-0000-4000-8000-0000000000e0', '2027000010', 'Marlene Fictícia'),
  pessoaDoEmpate('00000000-0000-4000-8000-0000000000e1', '2027000011', 'Helena Fictícia'),
];

async function responderSituacaoDoEmpate(page: Page): Promise<void> {
  await page.route(/\/pareceres-da-classificacao\/situacao$/, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CABECALHOS })
      : responderCom(route, [SITUACAO_DO_EMPATE], CABECALHOS),
  );
}

async function responderListaDoEmpate(page: Page): Promise<void> {
  await page.route(ROTA_DA_LISTA, (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    return responderCom(route, INSCRICOES_DO_EMPATE, {
      ...CABECALHOS,
      'X-Total-Count': String(INSCRICOES_DO_EMPATE.length),
    });
  });
}

export async function mockarParecerDaClassificacaoInterrompido(
  page: Page,
): Promise<SimulacaoDoParecer> {
  const simulacao = await mockarParecerDaClassificacao(page);
  await responderSituacaoDoEmpate(page);
  await responderListaDoEmpate(page);
  return simulacao;
}

function cabecalhosDaLista(temCursor: boolean): Record<string, string> {
  const cabecalhos: Record<string, string> = {
    ...CABECALHOS,
    'X-Total-Count': String(INSCRICOES.length),
  };
  if (!temCursor) cabecalhos['Link'] = '</api/x?cursor=p2>; rel="next"';
  return cabecalhos;
}

export async function mockarParecerDaClassificacaoComProximaPagina(
  page: Page,
): Promise<SimulacaoDoParecer> {
  const simulacao = await mockarParecerDaClassificacao(page);
  await page.route(ROTA_DA_LISTA, (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const temCursor = new URL(route.request().url()).searchParams.has('cursor');
    return responderCom(route, INSCRICOES, cabecalhosDaLista(temCursor));
  });
  return simulacao;
}
