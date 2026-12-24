import type { BancaDeAvaliacaoDto } from './cadastros-da-banca.contrato';
import type { components } from './schema';

export type BancaDeHomologacaoDto = components['schemas']['BancaDeHomologacaoDto'];

/**
 * O que a pessoa pode fazer, no processo, por causa das bancas em que está designada. Cada campo é
 * verdadeiro quando existe ao menos uma banca do processo em que ela pode praticar aquele ato.
 */
export interface CapacidadesNaBancaDto {
  readonly gerarEnvioAoInep: boolean;
  readonly importarRetornoDoInep: boolean;
  readonly consultarRetornoDoInep: boolean;
  readonly consultarEnviosDoInep: boolean;
  readonly resolverConflitoDoInep: boolean;
  readonly decidirHomologacao: boolean;
  readonly bancasDeHomologacao: readonly BancaDeHomologacaoDto[];
  /** Só as bancas em que a pessoa avalia; a API que ainda não as informa omite o campo. */
  readonly bancasDeAvaliacao?: readonly BancaDeAvaliacaoDto[];
}
