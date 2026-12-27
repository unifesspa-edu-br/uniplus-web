import type { IdentificacaoDoRecurso } from '@uniplus/shared-data/selecao';

export type Caminho = readonly (string | number)[];

export const caminhoDosRecursos = (processoSeletivoId: string): Caminho => [
  '/inscricao',
  processoSeletivoId,
  'recursos',
];

export const caminhoDoRecurso = (identificacao: IdentificacaoDoRecurso): Caminho => [
  ...caminhoDosRecursos(identificacao.processoSeletivoId),
  identificacao.prazoDeRecursoId,
];

export const caminhoDaVersao = (identificacao: IdentificacaoDoRecurso, versao: number): Caminho => [
  ...caminhoDoRecurso(identificacao),
  'versoes',
  versao,
];
