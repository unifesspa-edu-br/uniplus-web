import type { components } from './schema';

export type BancaDeHomologacaoDto = components['schemas']['BancaDeHomologacaoDto'];

/**
 * O que a pessoa pode fazer, no processo, por causa das bancas em que está designada. Cada campo é
 * verdadeiro quando existe ao menos uma banca do processo em que ela pode praticar aquele ato.
 */
export type CapacidadesNaBancaDto = components['schemas']['CapacidadesNaBancaDto'];
