import type { ConvocacaoDaAnaliseDto } from '@uniplus/shared-data/selecao';

/**
 * Como avisos, recusas e a caixa de seleção se referem à pessoa: pelo número da inscrição e pela chamada, nunca pelo
 * nome. A chamada distingue a inscrição convocada duas vezes.
 */
export function identificacaoDaPessoa({
  numeroInscricao,
  chamada,
}: ConvocacaoDaAnaliseDto): string {
  return `Inscrição ${numeroInscricao}, chamada ${chamada.numero}`;
}
