import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import {
  ESCOPO_MEMBRO,
  ehColetavel,
  type DadoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import type { FaseDoCronograma } from '../processo-seletivo.models';
import { descreverFase } from './descricao-da-fase';
import {
  formularioDaExigencia,
  type FormularioDaExigencia,
} from './exigencias/formulario-da-exigencia';
import type { FaseQueRespondeFormulario } from '../passos/formulario/obrigatoriedade-na-fase';

/**
 * Em que fase do cronograma um dado do candidato fica conhecido no processo, e o que isso proíbe
 * ao gatilho de uma exigência documental (UNI-REQ-0144, UNI-REQ-0077): nenhum documento é pedido
 * antes de o dado que o condiciona ser conhecido.
 *
 * É a mesma regra que o servidor confere ao gravar as exigências e ao publicar: o dado fica
 * conhecido na mais tardia entre a fase em que o catálogo o situa, a fase do formulário que o
 * coleta e a das dependências dele — os dados citados pela regra de derivação, ou o dado de membro
 * do agregado sobre grupo repetível. O dado coletado só pelo formulário de isenção vale apenas em
 * documento do formulário de isenção: inscrição e isenção podem dividir a fase, e por isso a regra
 * olha o formulário da exigência, e não a fase.
 *
 * O dado coletável que nenhum formulário coleta conta como coletado pela inscrição: é lá que o
 * passo do cronograma o acrescenta antes de gravar as exigências que o citam.
 */

const NASCIMENTO_MEMBRO = 'DATA_NASCIMENTO_MEMBRO_FAMILIA';
const IDADE_MEMBRO = 'IDADE_MEMBRO_FAMILIA';
const MAIORIDADE_MEMBRO = 'MAIOR_IDADE_MEMBRO_FAMILIA';

/** Um dado do catálogo com o tipo de fase em que ele fica conhecido. */
export interface DadoComFase extends DadoDoFormulario {
  readonly pontoResolucao: string;
}

/** Uma fase do cronograma do processo, na posição que ela ocupa nele. */
export interface FaseNoCronograma extends FaseQueRespondeFormulario {
  readonly ordem: number;
}

/** As fases do cronograma na posição de cada uma, com as marcas que dizem o que cada uma coleta. */
export function fasesNoCronograma(
  fases: readonly FaseDoCronograma[],
  fasePorId: ReadonlyMap<string, TipoFaseDto>,
): readonly FaseNoCronograma[] {
  return fases.map((fase) => {
    const { coletaInscricao, coletaSolicitacaoIsencao } = descreverFase(fase, fasePorId);
    return { codigo: fase.codigo, ordem: fase.ordem, coletaInscricao, coletaSolicitacaoIsencao };
  });
}

/** Onde a exigência é cobrada: a fase e o formulário em que o candidato apresenta o documento. */
export interface LugarDaExigencia {
  readonly faseCodigo: string;
  /** O formulário declarado; o que vale sai da fase, por `formularioDaExigencia`. */
  readonly formularioCodigo: string | null;
}

/** Um formulário do processo: o código, a fase em que é respondido, o que ele é e os dados que coleta. */
export interface FormularioQueColeta {
  readonly codigo: string;
  readonly faseCodigo: string;
  readonly daInscricao: boolean;
  readonly daIsencao: boolean;
  readonly dados: ReadonlySet<string>;
}

/** Os códigos dos formulários que o rascunho responde na fase. */
export function codigosDosFormulariosDaFase(
  producao: Pick<ProducaoDosDados, 'formularios'>,
  faseCodigo: string,
): readonly string[] {
  return producao.formularios
    .filter((formulario) => formulario.faseCodigo === faseCodigo)
    .map((formulario) => formulario.codigo);
}

/** Um grupo repetível de um formulário do processo: as ocorrências pelas quais um documento pode se repetir. */
export interface GrupoDaProducao {
  readonly codigo: string;
  readonly rotulo: string;
  /** Os dados de membro que o grupo coleta em cada ocorrência. */
  readonly campos: readonly string[];
}

/** O que decide a fase de cada dado no processo. */
export interface ProducaoDosDados {
  readonly fases: readonly FaseNoCronograma[];
  readonly formularios: readonly FormularioQueColeta[];
  /** Os dados de que cada dado derivado por regra do processo depende, pelo código do derivado. */
  readonly derivacoes: ReadonlyMap<string, readonly string[]>;
  readonly catalogo: ReadonlyMap<string, DadoComFase>;
  /** Os grupos repetíveis dos formulários do processo, pelo código, que é único no processo. */
  readonly grupos: ReadonlyMap<string, GrupoDaProducao>;
}

export function oProcessoResolve(dado: DadoComFase, producao: ProducaoDosDados): boolean {
  if (dado.binding.startsWith('REGRA_DE_CALCULO:')) return producao.derivacoes.has(dado.codigo);
  if (dado.binding.startsWith('INTEGRACAO:') || dado.binding.startsWith('INTEGRACAO_EXTERNA:'))
    return false;
  const membro = membroDoAgregado(dado);
  return membro === null || formularioQueColeta(membro, producao) !== null;
}

/** Por que o gatilho de uma exigência não pode citar o dado na fase dela. */
export type RecusaDeFase =
  /** O dado, ou um de que ele depende (`origem`), é conhecido numa fase que o cronograma não tem. */
  | {
      readonly tipo: 'FASE_FORA_DO_CRONOGRAMA';
      readonly dado: string;
      readonly origem: string;
      readonly faseCodigo: string;
    }
  /** O dado só é conhecido numa fase posterior à da exigência. */
  | { readonly tipo: 'FASE_POSTERIOR'; readonly dado: string; readonly faseCodigo: string }
  /** O dado vem do formulário de isenção, e o documento é de outro formulário. */
  | { readonly tipo: 'SO_DA_ISENCAO'; readonly dado: string; readonly faseCodigo: string };

/**
 * Por que o gatilho de uma exigência não pode citar o dado onde ela é cobrada, ou `null` quando
 * pode. A fase fora do cronograma e o formulário que falta não são recusados aqui: a recusa que
 * orienta é a da própria exigência, que a conferência dela e o campo do formulário dizem.
 */
export function recusaDeFaseDoGatilho(
  dado: string,
  lugar: LugarDaExigencia,
  producao: ProducaoDosDados,
): RecusaDeFase | null {
  const daExigencia = producao.fases.find((fase) => fase.codigo === lugar.faseCodigo);
  if (daExigencia === undefined) return null;
  const formularioCodigo = formularioDoLugarParaConferir(lugar, producao);
  if (formularioCodigo === undefined) return null;
  return (
    recusaPelaFase(dado, daExigencia, producao) ??
    recusaPelaIsencao(dado, formularioCodigo, producao)
  );
}

function formularioDoLugarParaConferir(
  lugar: LugarDaExigencia,
  producao: ProducaoDosDados,
): string | null | undefined {
  const codigos = codigosDosFormulariosDaFase(producao, lugar.faseCodigo);
  return formularioParaConferir(formularioDaExigencia(lugar.formularioCodigo, codigos));
}

/** O formulário contra o qual conferir a isenção: nenhum enquanto a fase aguarda; `undefined` se falta escolher. */
function formularioParaConferir(formulario: FormularioDaExigencia): string | null | undefined {
  switch (formulario.situacao) {
    case 'DEFINIDO':
      return formulario.codigo;
    case 'AGUARDA_FORMULARIO':
      return null;
    default:
      return undefined;
  }
}

function recusaPelaFase(
  dado: string,
  faseDaExigencia: FaseNoCronograma,
  producao: ProducaoDosDados,
): RecusaDeFase | null {
  const efetiva = faseEfetiva(dado, producao, new Set());
  if ('foraDoCronograma' in efetiva) {
    return { tipo: 'FASE_FORA_DO_CRONOGRAMA', dado, ...efetiva.foraDoCronograma };
  }
  if (efetiva.fase !== null && efetiva.fase.ordem > faseDaExigencia.ordem) {
    return { tipo: 'FASE_POSTERIOR', dado, faseCodigo: efetiva.fase.codigo };
  }
  return null;
}

function recusaPelaIsencao(
  dado: string,
  formularioCodigo: string | null,
  producao: ProducaoDosDados,
): RecusaDeFase | null {
  const isencoes = producao.formularios.filter((formulario) => formulario.daIsencao);
  if (isencoes.some((formulario) => formulario.codigo === formularioCodigo)) return null;
  const isencao = isencoes.find((formulario) =>
    dependeSoDaIsencao(dado, formulario, producao, new Set()),
  );
  return isencao === undefined
    ? null
    : { tipo: 'SO_DA_ISENCAO', dado, faseCodigo: isencao.faseCodigo };
}

/** Por que um documento não pode se repetir pelo grupo nomeado onde ele é cobrado. */
export type RecusaDaRepeticao =
  /** Nenhum formulário do processo tem o grupo. */
  | { readonly tipo: 'GRUPO_INEXISTENTE'; readonly grupo: string }
  /** O grupo existe, mas é respondido depois da fase do documento, ou só na isenção. */
  | {
      readonly tipo: 'GRUPO_FORA_DO_LUGAR';
      readonly grupo: GrupoDaProducao;
      readonly recusa: RecusaDeFase;
    };

/**
 * Por que o documento cobrado em `lugar` não pode se repetir pelo grupo de código dado, ou `null`
 * quando pode. É a regra com que o servidor confere a repetição (ADR-0138): cada campo do grupo
 * precisa ser conhecido na fase e no formulário do documento. O servidor faz essa conferência sem
 * o catálogo — o lugar em que o catálogo situa o dado de membro é conferido nos gatilhos que o
 * citam —, e por isso ela é feita aqui com o catálogo vazio, para não recusar o que ele aceita.
 */
export function recusaDaRepeticao(
  codigo: string,
  lugar: LugarDaExigencia,
  producao: ProducaoDosDados,
): RecusaDaRepeticao | null {
  const grupo = producao.grupos.get(codigo);
  if (grupo === undefined) return { tipo: 'GRUPO_INEXISTENTE', grupo: codigo };

  const semCatalogo = { ...producao, catalogo: new Map() };
  for (const campo of grupo.campos) {
    const recusa = recusaDeFaseDoGatilho(campo, lugar, semCatalogo);
    if (recusa !== null) return { tipo: 'GRUPO_FORA_DO_LUGAR', grupo, recusa };
  }
  return null;
}

/** Os campos que o gatilho cita além dos do candidato quando o documento se repete pelo grupo dado. */
export function camposDaRepeticao(
  codigo: string | null,
  producao: ProducaoDosDados,
): ReadonlySet<string> {
  const campos = codigo === null ? [] : (producao.grupos.get(codigo)?.campos ?? []);
  return new Set(
    campos.includes(NASCIMENTO_MEMBRO) ? [...campos, IDADE_MEMBRO, MAIORIDADE_MEMBRO] : campos,
  );
}

/** Se o dado é de membro de grupo repetível: só o gatilho de documento repetido pelo grupo o cita. */
export function ehCampoDeMembro(dado: Pick<DadoDoFormulario, 'escopo'>): boolean {
  return dado.escopo === ESCOPO_MEMBRO;
}

type ForaDoCronograma = {
  readonly foraDoCronograma: { readonly origem: string; readonly faseCodigo: string };
};
type FasesDoDado = { readonly fases: readonly FaseNoCronograma[] } | ForaDoCronograma;
type FaseEfetiva = { readonly fase: FaseNoCronograma | null } | ForaDoCronograma;

function faseEfetiva(
  dado: string,
  producao: ProducaoDosDados,
  emAvaliacao: Set<string>,
): FaseEfetiva {
  const proprias = fasesProprias(dado, producao);
  if ('foraDoCronograma' in proprias) return proprias;
  const dependencias = fasesDasDependencias(dado, producao, emAvaliacao);
  if ('foraDoCronograma' in dependencias) return dependencias;
  return { fase: maisTardia([...proprias.fases, ...dependencias.fases]) };
}

function fasesDasDependencias(
  dado: string,
  producao: ProducaoDosDados,
  emAvaliacao: Set<string>,
): FasesDoDado {
  const fases: FaseNoCronograma[] = [];
  if (emAvaliacao.has(dado)) return { fases };
  emAvaliacao.add(dado);
  for (const dependencia of dependenciasDoDado(dado, producao)) {
    const efetiva = faseEfetiva(dependencia, producao, emAvaliacao);
    if ('foraDoCronograma' in efetiva) return efetiva;
    if (efetiva.fase !== null) fases.push(efetiva.fase);
  }
  return { fases };
}

function fasesProprias(dado: string, producao: ProducaoDosDados): FasesDoDado {
  const doPonto = faseDoPontoDeResolucao(dado, producao);
  if ('foraDoCronograma' in doPonto) return doPonto;
  const fases = [...doPonto.fases];
  const coletor = formularioQueColeta(dado, producao);
  const doColetor =
    coletor === null
      ? undefined
      : producao.fases.find((fase) => fase.codigo === coletor.faseCodigo);
  if (doColetor !== undefined) fases.push(doColetor);
  return { fases };
}

function faseDoPontoDeResolucao(dado: string, producao: ProducaoDosDados): FasesDoDado {
  const ponto = producao.catalogo.get(dado)?.pontoResolucao;
  if (ponto === undefined) return { fases: [] };
  const fase = producao.fases.find((item) => item.codigo === ponto);
  return fase === undefined
    ? { foraDoCronograma: { origem: dado, faseCodigo: ponto } }
    : { fases: [fase] };
}

/** A de maior ordem; na igualdade, a primeira. */
function maisTardia(fases: readonly FaseNoCronograma[]): FaseNoCronograma | null {
  return fases.reduce<FaseNoCronograma | null>(
    (tardia, fase) => (tardia === null || fase.ordem > tardia.ordem ? fase : tardia),
    null,
  );
}

/**
 * O formulário que coleta o dado; para o coletável que nenhum coleta, a inscrição, que passa a
 * coletá-lo quando um gatilho o cita.
 */
export function formularioQueColeta(
  dado: string,
  producao: ProducaoDosDados,
): FormularioQueColeta | null {
  const coletor = producao.formularios.find((formulario) => formulario.dados.has(dado));
  if (coletor !== undefined) return coletor;

  const doCatalogo = producao.catalogo.get(dado);
  return doCatalogo !== undefined && ehColetavel(doCatalogo)
    ? (producao.formularios.find((formulario) => formulario.daInscricao) ?? null)
    : null;
}

function dependeSoDaIsencao(
  dado: string,
  isencao: FormularioQueColeta,
  producao: ProducaoDosDados,
  emAvaliacao: Set<string>,
): boolean {
  if (isencao.dados.has(dado)) return true;
  if (emAvaliacao.has(dado)) return false;
  emAvaliacao.add(dado);
  return dependenciasDoDado(dado, producao).some((dependencia) =>
    dependeSoDaIsencao(dependencia, isencao, producao, emAvaliacao),
  );
}

function dependenciasDoDado(dado: string, producao: ProducaoDosDados): readonly string[] {
  const doCatalogo = producao.catalogo.get(dado);
  const membro = doCatalogo === undefined ? null : membroDoAgregado(doCatalogo);
  const calculado =
    dado === IDADE_MEMBRO ? [NASCIMENTO_MEMBRO] : dado === MAIORIDADE_MEMBRO ? [IDADE_MEMBRO] : [];
  return [
    ...(producao.derivacoes.get(dado) ?? []),
    ...calculado,
    ...(membro === null ? [] : [membro]),
  ];
}

export function coletadoPelosFormularios(codigo: string, producao: ProducaoDosDados): boolean {
  return verificarColeta(codigo, producao, new Set());
}

function verificarColeta(
  codigo: string,
  producao: ProducaoDosDados,
  visitados: Set<string>,
): boolean {
  if (visitados.has(codigo)) return false;
  const dado = producao.catalogo.get(codigo);
  if (!dado) return false;
  if (ehColetavel(dado))
    return producao.formularios.some((formulario) => formulario.dados.has(codigo));
  const dependencias = dependenciasDoDado(codigo, producao);
  if (dependencias.length === 0) return false;
  const proximos = new Set(visitados).add(codigo);
  return dependencias.every((dependencia) => verificarColeta(dependencia, producao, proximos));
}

function membroDoAgregado(dado: Pick<DadoComFase, 'binding'>): string | null {
  return dado.binding.startsWith('RESUMO_DE_GRUPO:')
    ? dado.binding.slice('RESUMO_DE_GRUPO:'.length)
    : null;
}
