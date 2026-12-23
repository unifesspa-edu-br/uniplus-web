import type { ItemDeConferenciaDto } from '@uniplus/shared-data/selecao';

import type { RespostasDaConferencia } from '../cadastro/conferencia';

/*
 * Regras à espera da resposta da CGA, cada uma decidida num ponto só:
 * - concluir com item sem marcação é recusado: `faltaParaConcluir`;
 * - depois de reenvio ou reabertura as marcações ficam, com destaque nas anteriores ao reenvio:
 *   a tela não apaga marcação, e o destaque é o da lista de conferência;
 * - quem recebe um cadastro redistribuído começa sem marcação: vale o que a API envia.
 */

export function faltaParaConcluir(
  itens: readonly ItemDeConferenciaDto[],
  respostas: RespostasDaConferencia,
): readonly ItemDeConferenciaDto[] {
  return itens.filter((item) => !respostas[item.chave]);
}
