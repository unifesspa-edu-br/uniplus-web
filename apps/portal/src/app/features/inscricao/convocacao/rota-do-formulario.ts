import type { IdentificacaoDoFormularioDaConvocacao } from '@uniplus/shared-data/selecao';

export function rotaDoFormulario({
  processoSeletivoId,
  convocacaoId,
  formularioCodigo,
}: IdentificacaoDoFormularioDaConvocacao): readonly string[] {
  const convocacao = ['/inscricao', processoSeletivoId, 'convocacoes', convocacaoId];
  return [...convocacao, 'formularios', formularioCodigo];
}
