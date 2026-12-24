import type { BancaDoProcesso } from '../bancas-do-processo';
import type { RegraDoEdital } from './descricao-das-regras';

/** Uma banca de uma análise, como o cadastro da unidade a mostra. */
export interface BancaDaAnalise {
  /** O nome da banca e o lugar em que a composição dela se consulta. */
  readonly identificacao: BancaDoProcesso;
  readonly localDeTrabalho: string;
  readonly horarioDeTrabalho: string | null;
  readonly situacao: string;
}

/** Uma análise do processo, com as regras do edital e as bancas que a fazem. */
export interface AnaliseDasBancas {
  readonly nome: string;
  /** A unidade que cuida das bancas desta análise. */
  readonly unidade: string | null;
  readonly regras: readonly RegraDoEdital[];
  readonly bancas: readonly BancaDaAnalise[];
}
