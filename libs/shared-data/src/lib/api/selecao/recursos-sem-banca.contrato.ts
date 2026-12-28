import type { components } from './schema';

export { QuemEscolheABancaDoRecursoCodigo } from './schema';

export interface LocalDosRecursosSemBanca {
  readonly processoId: string;
  readonly faseId: string;
}

export type LugarContestadoDto = components['schemas']['LugarContestadoDto'];
export type RecursoSemBancaDto = components['schemas']['RecursoSemBancaDto'];
export type BancaDoRecursoDto = components['schemas']['BancaDoRecursoDto'];
export type BancaParaORecursoDto = components['schemas']['BancaParaORecursoDto'];
export type IndicarBancaDoRecursoRequest = components['schemas']['IndicarBancaDoRecursoRequest'];
