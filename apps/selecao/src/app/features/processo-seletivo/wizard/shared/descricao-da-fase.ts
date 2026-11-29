import { OrigemDataFaseCodigo, type TipoFaseDto } from '@uniplus/shared-data/configuracao';

import {
  PAPEL_PRELIMINAR,
  type FaseDoCronograma,
  type ProdutoDaFase,
} from '../processo-seletivo.models';
import { publicaResultadoDefinitivo } from './publicacoes-da-fase';

/**
 * O que a fase escolhida exige — nunca declarado pelo operador. É a diferença
 * entre perguntar "esta fase permite recurso?" e descobrir que ela permite
 * porque publica um resultado preliminar.
 *
 * As duas origens são distintas, e é por isso que a derivação recebe duas
 * entradas. Janela e agrupamento de etapas descrevem o **tipo de fase**, e vêm
 * do catálogo (ou do que a fase congelou dele). O que a fase publica é
 * declaração da **fase do cronograma**, em `produtos`: o catálogo não sabe o que
 * este edital resolveu publicar nela.
 */
export interface ExigenciasDaFase {
  readonly janelaObrigatoria: boolean;
  /** A fase publica ao menos um produto — não necessariamente um resultado. */
  readonly publicaProduto: boolean;
  /** A fase publica ao menos um produto preliminar, que é a âncora do prazo. */
  readonly admiteRecurso: boolean;
  /**
   * A fase não publica resultado definitivo, e por isso a publicação do processo exige o Fim dela.
   * É indicação da tela, derivada do que a fase declara publicar: não bloqueia gravar o rascunho
   * sem o Fim, e a recusa vem da API na publicação.
   */
  readonly fimObrigatorio: boolean;
  readonly agrupaEtapas: boolean;
}

/** Os atributos do tipo de fase que decidem exigência, venham do catálogo ou do congelado. */
interface AtributosDoTipoDeFase {
  readonly origemData: { readonly codigo: string };
  readonly agrupaEtapas: boolean;
  readonly coletaInscricao: boolean;
  readonly coletaSolicitacaoIsencao: boolean;
}

export function exigenciasDe(
  tipoDeFase: AtributosDoTipoDeFase,
  produtos: readonly ProdutoDaFase[],
): ExigenciasDaFase {
  return {
    janelaObrigatoria:
      tipoDeFase.origemData.codigo === OrigemDataFaseCodigo.NO_EDITAL ||
      tipoDeFase.coletaInscricao ||
      tipoDeFase.coletaSolicitacaoIsencao,
    publicaProduto: produtos.length > 0,
    admiteRecurso: produtos.some((produto) => produto.papel === PAPEL_PRELIMINAR),
    fimObrigatorio: !publicaResultadoDefinitivo(produtos),
    agrupaEtapas: tipoDeFase.agrupaEtapas,
  };
}

/**
 * A fase como o processo a conhece: rótulo, atributos e o que ela exige.
 *
 * **O que a fase congelou tem precedência sobre o catálogo**, e não o contrário.
 * O catálogo é vivo: editar o tipo de fase depois que um processo o congelou
 * não pode mudar o que aquele processo exige — ligar `agrupaEtapas` faria a
 * validação cobrar etapas de um edital que nunca as teve, e desligar esconderia
 * as que ele tem. O catálogo descreve a fase que acabou de ser acrescentada, que
 * ainda não congelou nada.
 *
 * O nome é a exceção deliberada: é rótulo de tela, e mostrar o atual ajuda quem
 * lê. Sem entrada no catálogo, o código é o que identifica a fase.
 */
export function descreverFase(
  fase: FaseDoCronograma,
  fasePorId: ReadonlyMap<string, TipoFaseDto>,
): DescricaoDaFase {
  const tipoDeFase = fasePorId.get(fase.tipoFaseId);
  return {
    nome: tipoDeFase?.nome ?? fase.codigo,
    publicaResultadoDefinitivo: publicaResultadoDefinitivo(fase.produtos),
    ...atributosDaFase(fase, tipoDeFase),
    foraDoCatalogo: tipoDeFase === undefined,
  };
}

type AtributosDescritos = Pick<
  DescricaoDaFase,
  'coletaInscricao' | 'coletaSolicitacaoIsencao' | 'exigencias'
>;

function atributosDaFase(
  fase: FaseDoCronograma,
  tipoDeFase: TipoFaseDto | undefined,
): AtributosDescritos {
  const { congelados } = fase;
  return congelados === null
    ? atributosDoCatalogo(fase, tipoDeFase)
    : atributosCongelados(congelados, fase.produtos);
}

function atributosCongelados(
  congelados: NonNullable<FaseDoCronograma['congelados']>,
  produtos: readonly ProdutoDaFase[],
): AtributosDescritos {
  return {
    coletaInscricao: congelados.coletaInscricao,
    coletaSolicitacaoIsencao: congelados.coletaSolicitacaoIsencao,
    exigencias: exigenciasDe(
      { ...congelados, origemData: { codigo: congelados.origemData } },
      produtos,
    ),
  };
}

function atributosDoCatalogo(
  fase: FaseDoCronograma,
  tipoDeFase: TipoFaseDto | undefined,
): AtributosDescritos {
  return {
    coletaInscricao: tipoDeFase?.coletaInscricao ?? false,
    coletaSolicitacaoIsencao: tipoDeFase?.coletaSolicitacaoIsencao ?? false,
    exigencias: tipoDeFase === undefined ? null : exigenciasDe(tipoDeFase, fase.produtos),
  };
}

/** A fase resolvida, como tela e validação precisam vê-la. */
export interface DescricaoDaFase {
  readonly nome: string;
  readonly publicaResultadoDefinitivo: boolean;
  readonly coletaInscricao: boolean;
  /** Se é nela que o candidato pede isenção da taxa — a fase do formulário de isenção. */
  readonly coletaSolicitacaoIsencao: boolean;
  /** `null` quando nem o catálogo nem o congelado descrevem a fase. */
  readonly exigencias: ExigenciasDaFase | null;
  readonly foraDoCatalogo: boolean;
}

/** Renumera a lista de 1 a N, na ordem em que ela está. */
export function renumerar(fases: readonly FaseDoCronograma[]): readonly FaseDoCronograma[] {
  return fases.map((fase, indice) => ({ ...fase, ordem: indice + 1 }));
}

/**
 * Os códigos das fases em que o candidato se inscreve, pelas marcas que a fase congelou ou, na
 * fase recém-acrescentada, pelas do catálogo.
 */
export function fasesQueColetamInscricao(
  fases: readonly FaseDoCronograma[],
  fasePorId: ReadonlyMap<string, TipoFaseDto>,
): ReadonlySet<string> {
  return new Set(
    fases
      .filter((fase) => descreverFase(fase, fasePorId).coletaInscricao)
      .map((fase) => fase.codigo),
  );
}
