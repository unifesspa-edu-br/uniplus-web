/** Um rótulo que o HTML mostra sozinho. */
export interface RotuloSimples {
  readonly rotulo: string;
}

/** Uma modalidade em que a pessoa concorre no curso. */
export interface ModalidadeDoCurso {
  readonly nome: string;
}

/** O critério do edital que desempatou, com a área que decidiu, quando houver. */
export interface DesempateDoCurso {
  readonly rotulo: string;
  readonly area?: RotuloSimples | null;
}

/** A vaga ocupada no curso, com a modalidade dela e a utilizada. */
export interface VagaDoCurso {
  readonly modalidadeDaVaga: ModalidadeDoCurso;
  readonly modalidadeUtilizada: ModalidadeDoCurso;
  readonly remanejada: boolean;
}

/** Uma colocação na lista de espera do curso, por modalidade. */
export interface ColocacaoDaListaDeEspera {
  readonly modalidade: ModalidadeDoCurso;
  readonly colocacao: number;
}

/** Uma causa da eliminação, com o rótulo e a descrição que o HTML mostra. */
export interface CausaDaEliminacaoNoCurso {
  readonly rotulo: string;
  readonly descricao: string;
}

/** As causas da eliminação numa edição do ENEM. */
export interface EliminacaoDaEdicao {
  readonly edicao: string;
  readonly zeroPorAusencia: boolean;
  readonly causas: readonly CausaDaEliminacaoNoCurso[];
}

/** A nota da pessoa numa área do ENEM. */
export interface NotaDaAreaDoEnem {
  readonly area: RotuloSimples;
  readonly nota: number;
  readonly presente: boolean;
}

/** Uma edição do ENEM que a pessoa indicou, com as notas por área. */
export interface EdicaoDoEnem {
  readonly edicao: string;
  readonly situacao: RotuloSimples;
  readonly valor: number | null;
  readonly valorSemAcrescimo: number | null;
  readonly usada: boolean;
  readonly motivoDaEscolha?: RotuloSimples | null;
  readonly areaDoDesempate?: RotuloSimples | null;
  readonly zeroPorAusencia: boolean;
  readonly causas: readonly CausaDaEliminacaoNoCurso[];
  readonly notasDasAreas: readonly NotaDaAreaDoEnem[];
}

/**
 * Um curso da inscrição como o cálculo o deixou, com só o que o HTML mostra. Aceita tanto a
 * leitura do julgamento do recurso quanto os cursos da consulta de uma inscrição da classificação.
 */
export interface CursoDaInscricaoNoCalculo {
  readonly opcao: number;
  readonly nome: string;
  readonly eliminada: boolean;
  readonly posicao: number | null;
  readonly notaFinal: number | null;
  readonly notaSemAcrescimo: number | null;
  readonly acrescimoAplicado: boolean | null;
  readonly situacao?: RotuloSimples | null;
  readonly desempate?: DesempateDoCurso | null;
  readonly empateSemCriterio: number | null;
  readonly modalidades?: readonly ModalidadeDoCurso[] | null;
  readonly vaga?: VagaDoCurso | null;
  readonly colocacoesNaListaDeEspera?: readonly ColocacaoDaListaDeEspera[] | null;
  readonly causas: readonly EliminacaoDaEdicao[];
  readonly edicoes?: readonly EdicaoDoEnem[] | null;
}
