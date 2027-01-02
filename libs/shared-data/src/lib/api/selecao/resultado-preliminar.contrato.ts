import type { components } from './schema';
export {
  ParticipacaoNoResultadoPreliminarCodigo,
  SituacaoDaAnaliseDaPessoaCodigo,
  SituacaoDoResultadoPreliminarCodigo,
} from './schema';

export type ResultadoPreliminarDaChamada = components['schemas']['ResultadoPreliminarDaChamadaDto'];
export type ConferenciaDoResultadoPreliminar =
  components['schemas']['ConferenciaDoResultadoPreliminarDto'];
export type ImpedimentoDoResultado = components['schemas']['ImpedimentoDoResultadoDto'];
export type BancaDoResultadoPreliminar = components['schemas']['BancaDoResultadoPreliminarDto'];
export type AnaliseDaPessoa = components['schemas']['AnaliseDaPessoaDto'];
export type PessoaDoResultadoPreliminar = components['schemas']['PessoaDoResultadoPreliminarDto'];
export type PublicarResultadoDaChamadaRequest =
  components['schemas']['PublicarResultadoDaChamadaRequest'];

/** A chamada e o resultado preliminar dela, como o endereço das consultas os identifica. */
export interface ChamadaDoResultado {
  readonly processoId: string;
  readonly faseId: string;
  readonly chamadaId: string;
  readonly produtoId: string;
}
