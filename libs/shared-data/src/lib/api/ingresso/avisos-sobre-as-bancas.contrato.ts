import type { components } from './schema';

/** Uma análise de um tipo de banca, numa etapa ou na própria fase (`etapaId` nulo). */
export type AnaliseSemBanca = components['schemas']['AnaliseSemBancaDto'];

/** As análises que a chamada terá sem banca. É só aviso: não impede publicar. */
export type AvisosSobreAsBancas = components['schemas']['AvisosSobreAsBancasDto'];
