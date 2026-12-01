import type { DadoCandidatoComOperadores } from '@uniplus/shared-data/configuracao';
import { OperadorCodigo } from '@uniplus/shared-data/selecao';
import {
  clausulasDe,
  comClausulaEm,
  comCondicaoEm,
  comCondicaoTrocadaEm,
  dadosEscolhiveis,
  problemasDeCondicoes,
  semClausulaEm,
  semCondicaoEm,
  valorEscalarDe,
  valoresDeListaDe,
  type ClausulaDeCondicoes,
  type CondicaoDeDado,
  type CondicaoPosicionada as CondicaoPosicionadaGenerica,
  type DadoEscolhivel,
} from '@uniplus/shared-inscricao/formulario';

import type { CondicaoGatilhoConfig, ExigenciaDeDocumento } from '../processo-seletivo.models';
import { DADO_MODALIDADE } from './exigencias/exigencias-documentais';
import {
  ehCondicaoDasModalidades,
  exigidoDeTodos,
  numerosDeClausula,
} from './exigencias/modalidades-da-exigencia';
import {
  orientacaoDaRecusaDeFase,
  orientacaoDoCampoDeMembroForaDaRepeticao,
  type NomesDaOrientacao,
} from './orientacao-da-recusa-do-dado';
import {
  ehCampoDeMembro,
  oProcessoResolve,
  recusaDeFaseDoGatilho,
  type DadoComFase,
  type LugarDaExigencia,
  type ProducaoDosDados,
} from './producao-dos-dados';

/**
 * O gatilho de uma exigência documental: a condição sobre dados do candidato que diz de quem
 * o documento é cobrado.
 *
 * O título de eleitor não se cobra de estrangeiro, de mulher nem de menor de dezoito; a
 * quitação com o serviço militar só se cobra de homem maior de dezoito, e nem dele quando é
 * indígena. As regras de predicado — forma do valor, alcance,
 * conferência — são do editor compartilhado em `@uniplus/shared-inscricao/formulario`, reexportado daqui para
 * que o resto do módulo tenha um só lugar de onde importar. O que fica neste arquivo é o que
 * é DESTA exigência: a restrição às modalidades, que tem controle próprio, e o modelo do
 * documento.
 */
export {
  RESPOSTAS_BOOLEANAS,
  VALOR_FALSO,
  VALOR_VERDADEIRO,
  alcanceDaCondicao,
  comOperador,
  comValorEscalar,
  comValoresDeLista,
  comparaComLista,
  condicaoNova,
  dadoEscolhivel,
  nomesDoCatalogo,
  problemaDaCondicao,
  rotuloDoOperador,
  valorEscalarDe,
  valoresDeListaDe,
  type CondicaoDeDado,
  type DadoEscolhivel,
  type OpcaoDeValor,
  type TipoDeDominio,
} from '@uniplus/shared-inscricao/formulario';

/** Uma condição junto com a posição que ela ocupa no gatilho — é por ela que a tela a edita. */
export type CondicaoPosicionada = CondicaoPosicionadaGenerica<CondicaoGatilhoConfig>;

/** Uma alternativa do gatilho: as condições que precisam valer JUNTAS para ela ser satisfeita. */
export type ClausulaDeGatilho = ClausulaDeCondicoes<CondicaoGatilhoConfig>;

/**
 * Os dados que um gatilho sabe avaliar, na ordem do catálogo, sem a restrição de fase da
 * exigência — o vocabulário com que a tela lê e confere condições já escritas. O que o editor
 * de uma exigência oferece é `dadosDoGatilhoNaFase`.
 *
 * A modalidade fica de fora: ela tem controle próprio — "quem deve entregar" —, alimentado
 * pelo quadro de vagas, e oferecê-la duas vezes deixaria duas telas escrevendo a mesma
 * cláusula.
 */
export function dadosParaGatilho(
  dados: readonly DadoCandidatoComOperadores[],
  dominiosDinamicos: ReadonlyMap<string, readonly string[]> = new Map(),
  rotulos: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map(),
): readonly DadoEscolhivel[] {
  return comRotulosDosValores(
    dadosEscolhiveis(dados, dominiosDinamicos, [DADO_MODALIDADE]),
    rotulos,
  );
}

/** Os rótulos que a tela mostra no lugar do código do valor, por dado; sem rótulo, vale o do catálogo. */
export function comRotulosDosValores(
  dados: readonly DadoEscolhivel[],
  rotulos: ReadonlyMap<string, ReadonlyMap<string, string>>,
): readonly DadoEscolhivel[] {
  return dados.map((dado) => {
    const dosValores = rotulos.get(dado.codigo);
    return dosValores === undefined ? dado : { ...dado, rotulos: dosValores };
  });
}

/** A fonte dos valores do dado cujo domínio são as modalidades que o processo oferta. */
const FONTE_MODALIDADE = 'MODALIDADE';

/** O dado cujas opções são as condições de atendimento que o processo oferta. */
const DADO_CONDICAO_ATENDIMENTO = 'CONDICAO_ATENDIMENTO';

/**
 * Os valores que o processo oferta para os dados de domínio dinâmico que o gatilho cita: as
 * condições de atendimento, e as modalidades para todo dado cujos valores são modalidades — a
 * modalidade da convocação inclusive. Decide pela fonte dos valores que o catálogo declara, como
 * o servidor ao conferir o gatilho, e não pelo código do dado.
 */
export function dominiosDoGatilho(
  dados: readonly DadoCandidatoComOperadores[],
  condicoesDeAtendimento: readonly string[],
  modalidades: readonly string[],
): ReadonlyMap<string, readonly string[]> {
  return new Map([
    [DADO_CONDICAO_ATENDIMENTO, condicoesDeAtendimento],
    ...dadosDeModalidade(dados).map((dado): [string, readonly string[]] => [
      dado.codigo,
      modalidades,
    ]),
  ]);
}

function dadosDeModalidade(
  dados: readonly DadoCandidatoComOperadores[],
): readonly DadoCandidatoComOperadores[] {
  return dados.filter((dado) => dado.fonteValores?.codigo === FONTE_MODALIDADE);
}

/**
 * O rótulo de cada valor dos dados cujos valores são modalidades ("código — nome"), para a
 * tela mostrá-lo no lugar do código; o valor gravado continua sendo o código.
 */
export function rotulosDoGatilho(
  dados: readonly DadoCandidatoComOperadores[],
  rotulosDasModalidades: ReadonlyMap<string, string>,
): ReadonlyMap<string, ReadonlyMap<string, string>> {
  return new Map(dadosDeModalidade(dados).map((dado) => [dado.codigo, rotulosDasModalidades]));
}

/** Como a opção nomeia o dado que a condição já cita e que esta exigência não pode citar. */
const MARCA_DO_DADO_NAO_CITAVEL = ' (não citável nesta exigência)';

/** O que o processo sabe ao oferecer os dados de um gatilho. */
export interface OfertaDoGatilho {
  readonly producao: ProducaoDosDados;
  readonly dominiosDinamicos: ReadonlyMap<string, readonly string[]>;
  /** Como a tela nomeia os valores de cada dado (modalidades como "código — nome"). */
  readonly rotulosDinamicos?: ReadonlyMap<string, ReadonlyMap<string, string>>;
  /** Os dados que a exigência já cita. */
  readonly citados?: readonly string[];
  /** Os campos de membro de grupo repetível que o documento pode citar. */
  readonly camposDaRepeticao?: ReadonlySet<string>;
}

/**
 * Os dados que o gatilho de uma exigência oferece onde ela é cobrada: os que o processo resolve — de
 * qualquer formulário, derivados e produzidos pela classificação — e que já são conhecidos até a
 * fase da exigência, sem o que só o formulário de isenção coleta no documento de outro formulário. Os que a exigência já cita e deixaram de ser citáveis vêm depois, marcados,
 * para a condição gravada continuar visível com o motivo ao lado.
 *
 * O campo de membro de grupo repetível só entra quando o documento se repete pelo grupo que o
 * coleta (`camposDaRepeticao`): ele tem um valor por ocorrência, e fora dela não há de quem lê-lo.
 */
export function dadosDoGatilhoNaFase(
  dados: readonly DadoComFase[],
  lugar: LugarDaExigencia,
  oferta: OfertaDoGatilho,
): readonly DadoEscolhivel[] {
  const citaveis = dados.filter((dado) => ehCitavelNaFase(dado, lugar, oferta));
  const naoCitaveis = marcadosComoNaoCitaveis(dados, citaveis, oferta.citados ?? []);
  return comRotulosDosValores(
    dadosEscolhiveis([...citaveis, ...naoCitaveis], oferta.dominiosDinamicos, [DADO_MODALIDADE]),
    oferta.rotulosDinamicos ?? new Map(),
  );
}

function ehCitavelNaFase(
  dado: DadoComFase,
  lugar: LugarDaExigencia,
  { producao, camposDaRepeticao = new Set<string>() }: OfertaDoGatilho,
): boolean {
  return (
    (!ehCampoDeMembro(dado) || camposDaRepeticao.has(dado.codigo)) &&
    oProcessoResolve(dado, producao) &&
    recusaDeFaseDoGatilho(dado.codigo, lugar, producao) === null
  );
}

function marcadosComoNaoCitaveis(
  dados: readonly DadoComFase[],
  citaveis: readonly DadoComFase[],
  citados: readonly string[],
): readonly DadoComFase[] {
  return dados
    .filter((dado) => citados.includes(dado.codigo) && !citaveis.includes(dado))
    .map((dado) => ({ ...dado, nome: `${dado.nome}${MARCA_DO_DADO_NAO_CITAVEL}` }));
}

/** A recusa de fase de uma condição do gatilho, com a orientação de como resolvê-la. */
export interface RecusaDeFaseNaCondicao {
  /** A posição da condição em `condicoes`. */
  readonly indice: number;
  readonly orientacao: string;
}

/**
 * As condições do gatilho que citam dado ainda não conhecido na fase da exigência, ou campo de membro
 * de grupo repetível em documento que não se repete pelo grupo que o coleta.
 */
export function recusasDeFaseDoGatilho(
  documento: ExigenciaDeDocumento,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
  camposDaRepeticao: ReadonlySet<string> = new Set(),
): readonly RecusaDeFaseNaCondicao[] {
  return documento.condicoes.flatMap((condicao, indice) => {
    if (condicao.dado.trim() === '') return [];
    const orientacao = ehCampoDeMembroForaDaRepeticao(condicao.dado, producao, camposDaRepeticao)
      ? orientacaoDoCampoDeMembroForaDaRepeticao(condicao.dado, producao, nomes)
      : orientacaoDaRecusaDoDado(condicao.dado, documento, producao, nomes);
    return orientacao === null ? [] : [{ indice, orientacao }];
  });
}

function ehCampoDeMembroForaDaRepeticao(
  dado: string,
  producao: ProducaoDosDados,
  camposDaRepeticao: ReadonlySet<string>,
): boolean {
  const doCatalogo = producao.catalogo.get(dado);
  return doCatalogo !== undefined && ehCampoDeMembro(doCatalogo) && !camposDaRepeticao.has(dado);
}

function orientacaoDaRecusaDoDado(
  dado: string,
  documento: ExigenciaDeDocumento,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
): string | null {
  const recusa = recusaDeFaseDoGatilho(dado, documento, producao);
  return recusa === null ? null : orientacaoDaRecusaDeFase(recusa, documento, producao, nomes);
}

/**
 * As alternativas do gatilho, na ordem, sem a condição de modalidade — que a tela edita pelo
 * controle de "quem deve entregar" e mostraria aqui como uma segunda verdade sobre o mesmo
 * restrição.
 */
export function clausulasDoGatilho(documento: ExigenciaDeDocumento): readonly ClausulaDeGatilho[] {
  return clausulasDe(documento.condicoes, DADO_MODALIDADE);
}

/** A exigência com uma condição a mais na alternativa indicada. */
export function comCondicao(
  documento: ExigenciaDeDocumento,
  clausula: number,
  dado: DadoEscolhivel,
): ExigenciaDeDocumento {
  return { ...documento, condicoes: comCondicaoEm(documento.condicoes, clausula, dado) };
}

/** A exigência com UMA condição trocada, endereçada pela posição que a tela conhece. */
export function comCondicaoTrocada(
  documento: ExigenciaDeDocumento,
  indice: number,
  condicao: CondicaoGatilhoConfig,
): ExigenciaDeDocumento {
  return { ...documento, condicoes: comCondicaoTrocadaEm(documento.condicoes, indice, condicao) };
}

/** A exigência sem aquela condição; a alternativa que fica vazia some e as demais renumeram. */
export function semCondicao(documento: ExigenciaDeDocumento, indice: number): ExigenciaDeDocumento {
  return { ...documento, condicoes: semCondicaoEm(documento.condicoes, indice) };
}

/**
 * A exigência com uma alternativa a mais — a segunda via pela qual o documento passa a ser
 * cobrado, combinada por OU com as que já existem.
 *
 * A restrição às modalidades acompanha: ela vale para o gatilho inteiro, e deixá-la de fora da
 * alternativa nova a faria valer para toda modalidade.
 */
export function comClausula(
  documento: ExigenciaDeDocumento,
  dado: DadoEscolhivel,
): ExigenciaDeDocumento {
  return { ...documento, condicoes: comClausulaEm(documento.condicoes, dado, DADO_MODALIDADE) };
}

/** A exigência sem aquela alternativa inteira. */
export function semClausula(documento: ExigenciaDeDocumento, numero: number): ExigenciaDeDocumento {
  return { ...documento, condicoes: semClausulaEm(documento.condicoes, numero) };
}

/**
 * O que impede o gatilho de ser gravado, espelhando o que o servidor confere: dado fora do
 * vocabulário, operador que o domínio não admite, e condição sem valor.
 *
 * A restrição às modalidades é conferida pelo seu próprio controle — "quem deve entregar" —,
 * contra o quadro de vagas, que este vocabulário não enxerga.
 */
export function problemasDoGatilho(
  documento: ExigenciaDeDocumento,
  dadosPorCodigo: ReadonlyMap<string, DadoEscolhivel>,
  nomeNoCatalogo: ReadonlyMap<string, string> = new Map(),
): readonly string[] {
  return problemasDeCondicoes(documento.condicoes, dadosPorCodigo, nomeNoCatalogo, [
    DADO_MODALIDADE,
  ]);
}

/**
 * As modalidades da restrição do gatilho, ou `null` quando ele não tem restrição uniforme.
 *
 * A restrição é a mesma cláusula `MODALIDADE EM [...]`, com a mesma lista, em TODAS as
 * alternativas — a forma que o controle "quem deve entregar" grava. Só então ela restringe o
 * gatilho inteiro; presente em algumas alternativas, é condição delas e de mais nenhuma.
 */
export function modalidadesUniformes(documento: ExigenciaDeDocumento): readonly string[] | null {
  if (documento.condicoes.length === 0) return null;

  const listasPorAlternativa = listasDeModalidadesPorAlternativa(documento.condicoes);
  const [primeira] = listasPorAlternativa[0] ?? [];
  if (primeira === undefined) return null;
  if (!listasPorAlternativa.every((listas) => listas.includes(primeira))) return null;
  const modalidadesRestritas: readonly string[] = JSON.parse(primeira);
  return modalidadesRestritas;
}

function listasDeModalidadesPorAlternativa(
  condicoes: readonly CondicaoGatilhoConfig[],
): readonly (readonly string[])[] {
  return numerosDeClausula(condicoes).map((numero) =>
    condicoes
      .filter((condicao) => condicao.clausula === numero && ehCondicaoDasModalidades(condicao))
      .map((condicao) => JSON.stringify(valoresDeListaDe(condicao))),
  );
}

/**
 * Se a exigência pode ser cobrada de quem concorre na modalidade — a mesma regra do domínio
 * (`DocumentoExigido.PodeAlcancarModalidade`). A de todo candidato alcança qualquer uma; a
 * condicional sem condição nenhuma, nenhuma. Nas demais, basta uma alternativa cujas condições
 * sobre modalidade aceitem o código: as sobre outros dados não se sabem antes da inscrição, e
 * a alternativa sem condição de modalidade alcança qualquer uma.
 *
 * Vale para qualquer operador que o domínio aceita, não só o `EM` que o editor escreve: o
 * gatilho gravado por outro caminho continua sendo cobrado.
 */
export function podeAlcancarModalidade(
  documento: ExigenciaDeDocumento,
  modalidadeCodigo: string,
): boolean {
  if (exigidoDeTodos(documento)) return true;
  if (documento.condicoes.length === 0) return false;

  return numerosDeClausula(documento.condicoes).some((numero) =>
    documento.condicoes
      .filter((condicao) => condicao.clausula === numero && condicao.dado === DADO_MODALIDADE)
      .every((condicao) => condicaoDeModalidadeAceita(condicao, modalidadeCodigo)),
  );
}

function condicaoDeModalidadeAceita(condicao: CondicaoDeDado, modalidadeCodigo: string): boolean {
  switch (condicao.operador) {
    case OperadorCodigo.IGUAL:
      return valorEscalarDe(condicao) === modalidadeCodigo;
    case OperadorCodigo.DIFERENTE:
      return valorEscalarDe(condicao) !== modalidadeCodigo;
    case OperadorCodigo.ALGUM_DE:
      return valoresDeListaDe(condicao).includes(modalidadeCodigo);
    case OperadorCodigo.NENHUM_DE:
      return !valoresDeListaDe(condicao).includes(modalidadeCodigo);
    default:
      return false;
  }
}
