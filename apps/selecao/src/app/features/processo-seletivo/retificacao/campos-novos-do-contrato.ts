import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';

export const CAMPOS_NOVOS_DA_BANCA = [
  'criterioDeAtribuicaoDoRecurso',
  'presidenciaPodeRedesignarAnalise',
  'presidenciaPodeRedesignarRecurso',
  'bancaQueJulgaORecurso',
] as const satisfies readonly (keyof DocumentoDaConfiguracaoBanca)[];
