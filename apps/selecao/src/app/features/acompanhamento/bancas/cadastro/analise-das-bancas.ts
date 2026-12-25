import type { ListaDeConferenciaDaAnaliseDto } from '@uniplus/shared-data/selecao';
import type { BancaDoProcesso } from '../bancas-do-processo';
import type { PeriodoDoCronograma } from './periodo-do-cronograma';
import type { ParametrosEmVigor } from './formulario-dos-parametros';
import type { BancaParaAlterar } from './banca-para-alterar';
import type { RegraDoEdital } from './descricao-das-regras';

/** Uma banca de uma análise, como o cadastro da unidade a mostra. */
export interface BancaDaAnalise {
  /** O nome da banca e o lugar em que a composição dela se consulta. */
  readonly identificacao: BancaDoProcesso;
  /** O que a janela de alteração abre: o cadastro e a revisão lida. */
  readonly cadastro: BancaParaAlterar;
  /** O local próprio da banca ou, sem ele, o do edital, identificado como tal. */
  readonly local: string;
  /** Uma frase por período de trabalho; vazia quando não foi informado. */
  readonly horarios: readonly string[];
  readonly situacao: string;
  /** A banca encerrada continua na lista e não aceita mudança. */
  readonly encerrada: boolean;
}

/** A entrevista de uma análise: o que está em vigor e a revisão lida. */
export interface EntrevistaDaAnalise extends ParametrosEmVigor {
  readonly revisao: string;
}

export interface ListaDaAnalise {
  /** Nula quando não há uma lista para a análise toda; o `aviso` diz por quê. */
  readonly emVigor: ListaDeConferenciaDaAnaliseDto | null;
  readonly aviso: string | null;
  readonly julgaRecurso: boolean;
  /** A revisão da escolha, já com as aspas. */
  readonly revisao: string;
}

/** Uma análise do processo, com as regras do edital e as bancas que a fazem. */
export interface AnaliseDasBancas {
  /** O da banca que o edital declara: é ele que identifica a análise. */
  readonly bancaDeclaradaId: string;
  readonly etapaId: string | null;
  readonly titulo: string;
  readonly regras: readonly RegraDoEdital[];
  readonly bancas: readonly BancaDaAnalise[];
  readonly podeAlterar: boolean;
  /** A fase é organizada em chamadas: o período de trabalho pede o número da chamada. */
  readonly organizadaEmChamadas: boolean;
  /** Nula na análise sem entrevista. */
  readonly entrevista: EntrevistaDaAnalise | null;
  readonly lista: ListaDaAnalise;
  readonly unidade: string;
  readonly periodo: PeriodoDoCronograma;
  readonly aceitaOutraBanca: boolean;
  readonly faltaSegundaBanca: boolean;
}
