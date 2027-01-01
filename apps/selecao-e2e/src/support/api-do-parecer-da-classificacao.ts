import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  InscricaoComParecerDto,
  ParecerRelidoDto,
  PedidoDoParecerDaClassificacao,
  SituacaoDosPareceresDto,
} from '@uniplus/shared-data/selecao';
import { CORS, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import { problema, type Resposta } from './api-do-parecer-dos-documentos';
import { responder, responderCom } from './responder';

export const FASE_DA_CLASSIFICACAO = '00000000-0000-4000-8000-0000000000f1';
export const BANCA_DA_CLASSIFICACAO = '00000000-0000-4000-8000-0000000000b1';
export const CALCULO = '00000000-0000-4000-8000-0000000000c1';
export const MOTIVO_DESFAVORAVEL = '00000000-0000-4000-8000-0000000000d2';
export const INSCRICOES_ELIMINADAS = [
  '00000000-0000-4000-8000-0000000000e1',
  '00000000-0000-4000-8000-0000000000e2',
];

export interface EnvioDoParecer {
  readonly corpo: PedidoDoParecerDaClassificacao;
  readonly chave: string | undefined;
}

export interface SimulacaoDoParecer {
  readonly envios: EnvioDoParecer[];
  recusa: Resposta | null;
  calculoRefeito: boolean;
  leiturasDaSituacao: number;
  /** A primeira inscrição eliminada já tem parecer; ligar antes de abrir a tela. */
  comParecer: boolean;
  /** Quantas vezes o texto de um parecer foi pedido. */
  leiturasDoParecer: number;
}

/** Curtas de propósito: sem a quebra, as duas caberiam na mesma linha do diálogo. */
export const LINHAS_DO_PARECER = ['Redação abaixo do mínimo.', 'Edição de 2025.'] as const;

const CABECALHOS = { ...CORS, 'access-control-expose-headers': 'X-Total-Count, Link' };

function motivo(motivoId: string, codigo: 'FAVORAVEL' | 'DESFAVORAVEL', descricao: string) {
  const rotulo = codigo === 'FAVORAVEL' ? 'favorável' : 'desfavorável';
  return { motivoId, codigo, descricao, sentido: { codigo, rotulo } };
}

const SITUACAO: SituacaoDosPareceresDto = {
  produtoId: '00000000-0000-4000-8000-0000000000a1',
  nome: 'Resultado preliminar',
  situacao: { codigo: 'CALCULADA', rotulo: 'Classificação calculada' },
  calculo: { id: CALCULO, numeroDoCalculo: 1, calculadoEm: '2026-12-23T12:00:00Z' },
  resultadoPublicado: false,
  aceitaParecer: true,
  motivoDeNaoAceitar: null,
  aceitaApontamento: false,
  motivoDeNaoAceitarApontamento: null,
  totais: { inscricoes: 3, comParecerQueVale: 0, semParecer: 3, parecerDeixouDeValer: 0 },
  gruposDeCausas: [
    {
      grupo: '1-0',
      causas: [{ codigo: 'REDACAO', rotulo: 'Redação', descricao: 'Redação abaixo de 400 pontos' }],
      inscricoes: 2,
      pendentes: 2,
    },
  ],
  motivos: [
    motivo('00000000-0000-4000-8000-0000000000d1', 'FAVORAVEL', 'Cálculo confere'),
    motivo(MOTIVO_DESFAVORAVEL, 'DESFAVORAVEL', 'Eliminação confere'),
  ],
};

const PARECER_DADO: NonNullable<InscricaoComParecerDto['parecer']> = {
  id: '00000000-0000-4000-8000-0000000000a9',
  situacao: { codigo: 'VALE', rotulo: 'Vale para este cálculo' },
  motivoDeNaoValer: null,
  motivo: SITUACAO.motivos[1],
  itensDescumpridos: ['3.8', '9.2.1'],
  temTextoComplementar: true,
  decididoEm: '2026-12-23T12:00:00Z',
  decididoPorNome: 'Pessoa Fictícia',
};

function cursoDeFisica(eliminada: boolean): InscricaoComParecerDto['cursos'][number] {
  return {
    ofertaCursoOrigemId: '00000000-0000-4000-8000-0000000000f1',
    opcao: 1,
    nome: 'Física',
    eliminada,
    posicao: null,
    notaFinal: null,
    notaSemAcrescimo: null,
    acrescimoAplicado: null,
    empateSemCriterio: null,
    causas: [],
  };
}

/** O que o cálculo dá a quem classificou no curso. */
const CLASSIFICACAO_NO_CURSO = {
  posicao: 12,
  notaFinal: 740.5,
  notaSemAcrescimo: 700.25,
  acrescimoAplicado: true,
  desempate: {
    codigo: 'DESEMPATE_MAIOR_NOTA_AREA_ENEM',
    rotulo: 'Maior nota em área',
    area: { codigo: 'REDACAO', rotulo: 'Redação' },
  },
  empateSemCriterio: 3,
} as const;

function cursosDe(eliminada: boolean): InscricaoComParecerDto['cursos'] {
  if (eliminada) return [cursoDeFisica(true)];
  const primeiro = { ...cursoDeFisica(false), ...CLASSIFICACAO_NO_CURSO };
  const segundo = {
    ...cursoDeFisica(false),
    ofertaCursoOrigemId: '00000000-0000-4000-8000-0000000000f2',
    opcao: 2,
    nome: 'Química',
    posicao: 4,
    notaFinal: 650,
  };
  return [primeiro, segundo];
}

function sentidoDe(eliminada: boolean): InscricaoComParecerDto['sentido'] {
  return eliminada
    ? { codigo: 'DESFAVORAVEL', rotulo: 'desfavorável' }
    : { codigo: 'FAVORAVEL', rotulo: 'favorável' };
}

function inscricao(
  inscricaoId: string,
  numeroInscricao: string,
  eliminada: boolean,
): InscricaoComParecerDto {
  return {
    inscricaoId,
    numeroInscricao,
    sentido: sentidoDe(eliminada),
    grupoDeCausas: eliminada ? '1-0' : null,
    causas: eliminada ? SITUACAO.gruposDeCausas[0].causas : [],
    cursos: cursosDe(eliminada),
    parecer: null,
  };
}

export const INSCRICOES: readonly InscricaoComParecerDto[] = [
  inscricao('00000000-0000-4000-8000-0000000000e0', '2027000001', false),
  inscricao(INSCRICOES_ELIMINADAS[0], '2027000002', true),
  inscricao(INSCRICOES_ELIMINADAS[1], '2027000003', true),
];

function capacidades() {
  return {
    gerarEnvioAoInep: false,
    importarRetornoDoInep: false,
    consultarRetornoDoInep: false,
    consultarEnviosDoInep: false,
    resolverConflitoDoInep: false,
    decidirHomologacao: false,
    bancasDeHomologacao: [],
    emitirParecerDaClassificacao: true,
    bancasDaClassificacao: [
      { faseId: FASE_DA_CLASSIFICACAO, bancaId: BANCA_DA_CLASSIFICACAO, nome: 'Banca avaliadora' },
    ],
  };
}

async function registrarParecer(route: Route, simulacao: SimulacaoDoParecer): Promise<void> {
  const corpo: PedidoDoParecerDaClassificacao = route.request().postDataJSON();
  simulacao.envios.push({ corpo, chave: route.request().headers()['idempotency-key'] });
  if (simulacao.recusa) return responderRecusa(route, simulacao.recusa);
  await responderCom(
    route,
    { quantidadeDePareceres: corpo.inscricaoIds.length, decididoEm: '2026-12-23T13:00:00Z' },
    CABECALHOS,
  );
}

async function responderRecusa(route: Route, recusa: Resposta): Promise<void> {
  await route.fulfill({
    status: recusa.status,
    headers: CORS,
    contentType: 'application/problem+json',
    body: JSON.stringify(recusa.corpo),
  });
}

function comOParecerDado(simulacao: SimulacaoDoParecer): readonly InscricaoComParecerDto[] {
  if (!simulacao.comParecer) return INSCRICOES;
  return INSCRICOES.map((item) =>
    item.inscricaoId === INSCRICOES_ELIMINADAS[0] ? { ...item, parecer: PARECER_DADO } : item,
  );
}

type EdicaoDoEnem = NonNullable<ParecerRelidoDto['cursos'][number]['edicoes']>[number];
type ModalidadeDaInscricao = NonNullable<ParecerRelidoDto['cursos'][number]['modalidades']>[number];
type NotaDaArea = NonNullable<EdicaoDoEnem['notasDasAreas']>[number];
type CursoDaInscricao = InscricaoComParecerDto['cursos'][number];

const MODALIDADES_DO_CURSO: readonly ModalidadeDaInscricao[] = [
  { codigo: 'AMPLA_CONCORRENCIA', nome: 'Ampla concorrência' },
];

/** As cinco áreas do ENEM, com os códigos e rótulos que o resto do projeto usa. */
const AREAS_DO_ENEM: readonly { codigo: string; rotulo: string }[] = [
  { codigo: 'REDACAO', rotulo: 'Redação' },
  { codigo: 'CIENCIAS_DA_NATUREZA', rotulo: 'Ciências da Natureza' },
  { codigo: 'CIENCIAS_HUMANAS', rotulo: 'Ciências Humanas' },
  { codigo: 'LINGUAGENS', rotulo: 'Linguagens' },
  { codigo: 'MATEMATICA', rotulo: 'Matemática' },
];

/** A nota de cada uma das cinco áreas, na ordem de AREAS_DO_ENEM. */
function cincoNotas(notas: readonly number[]): readonly NotaDaArea[] {
  return AREAS_DO_ENEM.map((area, indice) => ({ area, nota: notas[indice], presente: true }));
}

/** A mesma causa que a inscrição eliminada já tem na simulação. */
const [CAUSA_DA_REDACAO] = SITUACAO.gruposDeCausas[0].causas;

/** Quem foi eliminado: nenhuma edição é usada; a que não serviu traz a causa, e a nota da Redação combina com ela. */
const EDICAO_DA_ELIMINACAO: readonly EdicaoDoEnem[] = [
  {
    edicao: '2024',
    situacao: { codigo: 'ELIMINADA', rotulo: 'Eliminada' },
    valor: 380,
    valorSemAcrescimo: 380,
    usada: false,
    motivoDaEscolha: null,
    areaDoDesempate: null,
    zeroPorAusencia: false,
    causas: [CAUSA_DA_REDACAO],
    notasDasAreas: cincoNotas([380, 540.5, 570, 610, 590]),
  },
];

/** A edição não usada de quem se classificou: vale menos que a usada e não traz motivo da escolha. */
const EDICAO_NAO_USADA: EdicaoDoEnem = {
  edicao: '2023',
  situacao: { codigo: 'VALIDA', rotulo: 'Válida' },
  valor: 620.75,
  valorSemAcrescimo: 600.25,
  usada: false,
  motivoDaEscolha: null,
  areaDoDesempate: null,
  zeroPorAusencia: false,
  causas: [],
  notasDasAreas: cincoNotas([600, 530.5, 560, 595, 615]),
};

/** A edição usada do curso em que a pessoa se classificou: vale a nota final e a nota sem acréscimo do curso. */
function edicaoUsadaDoCurso(curso: CursoDaInscricao): EdicaoDoEnem {
  return {
    edicao: '2024',
    situacao: { codigo: 'VALIDA', rotulo: 'Válida' },
    valor: curso.notaFinal,
    valorSemAcrescimo: curso.notaSemAcrescimo,
    usada: true,
    motivoDaEscolha: { codigo: 'MAIOR_NOTA', rotulo: 'Maior nota' },
    areaDoDesempate: null,
    zeroPorAusencia: false,
    causas: [],
    notasDasAreas: cincoNotas([640, 555.5, 580, 620, 605]),
  };
}

/** A consulta devolve a inscrição pedida, com as notas e a modalidade que só ela traz. */
function inscricaoComDadosDaLeitura(inscricao: InscricaoComParecerDto): ParecerRelidoDto {
  return {
    ...inscricao,
    cursos: inscricao.cursos.map((curso) => ({
      ...curso,
      modalidades: MODALIDADES_DO_CURSO,
      edicoes: curso.eliminada
        ? EDICAO_DA_ELIMINACAO
        : [EDICAO_NAO_USADA, edicaoUsadaDoCurso(curso)],
    })),
    textoComplementar: inscricao.parecer ? LINHAS_DO_PARECER.join('\n') : null,
  };
}

async function lerUmParecer(route: Route, simulacao: SimulacaoDoParecer): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  simulacao.leiturasDoParecer += 1;
  const pedida = /pareceres-da-classificacao\/([0-9a-f-]{36})/.exec(route.request().url())?.[1];
  const inscricao = comOParecerDado(simulacao).find((item) => item.inscricaoId === pedida);
  if (!inscricao) return route.fulfill({ status: 404, headers: CORS });
  await responderCom(route, inscricaoComDadosDaLeitura(inscricao), CABECALHOS);
}

/** O que a API faz com quem não pode ver: omite o número ou recusa a lista inteira. */
export type AcessoAosDados = 'completo' | 'sem-numero' | 'recusado';

function listar(
  route: Route,
  simulacao: SimulacaoDoParecer,
  acesso: AcessoAosDados,
): Promise<void> {
  if (acesso === 'recusado') return route.fulfill({ status: 404, headers: CORS });
  const todas = comOParecerDado(simulacao);
  const inscricoes =
    acesso === 'completo' ? todas : todas.map((item) => ({ ...item, numeroInscricao: undefined }));
  return responderCom(route, inscricoes, {
    ...CABECALHOS,
    'X-Total-Count': String(inscricoes.length),
  });
}

function listarOuRegistrar(
  route: Route,
  simulacao: SimulacaoDoParecer,
  acesso: AcessoAosDados,
): Promise<void> {
  const metodo = route.request().method();
  if (metodo === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  if (metodo === 'POST') return registrarParecer(route, simulacao);
  return listar(route, simulacao, acesso);
}

function situacaoAtual(simulacao: SimulacaoDoParecer): SituacaoDosPareceresDto[] {
  simulacao.leiturasDaSituacao += 1;
  const calculo = simulacao.calculoRefeito
    ? {
        id: '00000000-0000-4000-8000-0000000000c2',
        numeroDoCalculo: 2,
        calculadoEm: '2026-12-23T13:00:00Z',
      }
    : SITUACAO.calculo;
  return [{ ...SITUACAO, calculo }];
}

async function isolarApi(page: Page): Promise<void> {
  const corpo = problema(404, 'uniplus.nao_simulado', 'Rota não simulada').corpo;
  await page.route(/\/api\//, (route) =>
    route.fulfill({ status: 404, headers: CORS, body: JSON.stringify(corpo) }),
  );
  await mockPermissoesEfetivas(page, []);
}

async function responderPareceres(
  page: Page,
  simulacao: SimulacaoDoParecer,
  acesso: AcessoAosDados,
): Promise<void> {
  const situacao = /\/pareceres-da-classificacao\/situacao$/;
  await responder(page, situacao, () => situacaoAtual(simulacao), CABECALHOS);
  await page.route(/\/pareceres-da-classificacao(?:\?.*)?$/, (route) =>
    listarOuRegistrar(route, simulacao, acesso),
  );
  await page.route(/\/pareceres-da-classificacao\/[0-9a-f-]{36}\?.*$/, (route) =>
    lerUmParecer(route, simulacao),
  );
}

function simulacaoInicial(): SimulacaoDoParecer {
  return {
    envios: [],
    recusa: null,
    calculoRefeito: false,
    leiturasDaSituacao: 0,
    comParecer: false,
    leiturasDoParecer: 0,
  };
}

export async function mockarParecerDaClassificacao(
  page: Page,
  acesso: AcessoAosDados = 'completo',
): Promise<SimulacaoDoParecer> {
  const simulacao = simulacaoInicial();
  await isolarApi(page);
  await responder(page, /\/capacidades-na-banca(?:\?.*)?$/, capacidades(), CABECALHOS);
  await responderPareceres(page, simulacao, acesso);
  return simulacao;
}
