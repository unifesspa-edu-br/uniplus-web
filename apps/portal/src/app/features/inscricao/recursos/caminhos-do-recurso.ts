import type { IdentificacaoDoRecurso } from '@uniplus/shared-data/selecao';

export type Caminho = readonly (string | number)[];

export const caminhoDosRecursos = (processoSeletivoId: string): Caminho => [
  '/inscricao',
  processoSeletivoId,
  'recursos',
];

export const caminhoDoRecurso = ({
  processoSeletivoId,
  prazoDeRecursoId,
}: IdentificacaoDoRecurso): Caminho => [
  ...caminhoDosRecursos(processoSeletivoId),
  prazoDeRecursoId,
];

export const caminhoDaVersao = (identificacao: IdentificacaoDoRecurso, versao: number): Caminho => [
  ...caminhoDoRecurso(identificacao),
  'versoes',
  versao,
];
