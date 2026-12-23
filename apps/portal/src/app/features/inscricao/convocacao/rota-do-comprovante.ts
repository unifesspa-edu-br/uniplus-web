import type { IdentificacaoDoFormularioDaConvocacao } from '@uniplus/shared-data/selecao';

/** O endereço do comprovante de um envio do formulário, pelo número dele. */
export function rotaDoComprovante(
  { processoSeletivoId, convocacaoId, formularioCodigo }: IdentificacaoDoFormularioDaConvocacao,
  numero: number,
): readonly string[] {
  return [
    '/inscricao',
    processoSeletivoId,
    'convocacoes',
    convocacaoId,
    'formularios',
    formularioCodigo,
    'comprovantes',
    String(numero),
  ];
}
