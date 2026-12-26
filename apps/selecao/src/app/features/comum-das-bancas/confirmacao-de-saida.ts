import { computed, inject, type Signal } from '@angular/core';

import { avisarAoFecharAJanelaEnquanto } from '../processo-seletivo/wizard/shared/aviso-ao-fechar-a-janela';
import { ConfirmacaoDeSaida } from '../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';

export const ESCOLHAS_PERDIDAS = 'As escolhas e os textos que você não enviou serão perdidos.';

/** O aviso de saída, com o que pode já ter sido gravado e o que se perde; vazio sem pendência. */
export function avisoDeSaida(
  talvezRegistrados: readonly string[],
  perdidos: readonly string[],
): string {
  const frases = [...talvezRegistrados, ...perdidos];
  return frases.length > 0 ? `${frases.join(' ')} Sair mesmo assim?` : '';
}

/**
 * Pede confirmação enquanto houver aviso, ao sair pela aplicação e ao fechar ou recarregar a
 * página, quando o texto é o do navegador. Chamar em contexto de injeção.
 */
export function confirmacaoDeSaidaCom(aviso: Signal<string>): () => boolean {
  const confirmacao = inject(ConfirmacaoDeSaida);
  avisarAoFecharAJanelaEnquanto(computed(() => aviso() !== ''));
  return () => aviso() === '' || confirmacao.confirmar(aviso());
}
