import type { FiltroDaApuracao } from '@uniplus/shared-data/selecao';

export const FILTRO_PADRAO_DAS_DECISOES: FiltroDaApuracao = {
  sugestao: 'todas',
  situacaoDoParecer: 'sem-parecer',
  numeroDaInscricao: null,
};
export const OPCOES_DE_SUGESTAO = [
  { value: 'todas', label: 'Todas' },
  { value: 'deferir', label: 'Sugere deferir' },
  { value: 'nao-deferir', label: 'Não sugere deferir' },
  { value: 'sem-sugestao', label: 'Sem sugestão (apuração não concluída)' },
] as const;
export const OPCOES_DE_SITUACAO_DO_PARECER = [
  { value: 'todas', label: 'Todas' },
  { value: 'sem-parecer', label: 'Sem parecer' },
  { value: 'com-parecer', label: 'Com parecer' },
] as const;
export function filtroEhPadrao(filtro: FiltroDaApuracao): boolean {
  return (
    filtro.sugestao === 'todas' &&
    filtro.situacaoDoParecer === 'sem-parecer' &&
    filtro.numeroDaInscricao === null
  );
}
