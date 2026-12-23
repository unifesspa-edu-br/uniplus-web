import { Signal, computed, linkedSignal } from '@angular/core';
import type { CalculoDaClassificacaoDoItem } from '@uniplus/shared-data/selecao';
import type { LeituraPorCursor } from '@uniplus/shared-ui/components';

/**
 * O cálculo cujos totais a tela mostra: o escolhido pela pessoa ou, sem escolha, o mais recente da
 * primeira página, que continua valendo enquanto ela percorre as outras. Criar em contexto de
 * injeção.
 */
export function calculoEmTela(
  chave: Signal<string>,
  lista: LeituraPorCursor<CalculoDaClassificacaoDoItem>,
) {
  const escolhido = linkedSignal<string, string | null>({
    source: chave,
    computation: () => null,
  });
  const maisRecente = linkedSignal<{ chave: string; primeiro: string | null }, string | null>({
    source: () => ({
      chave: chave(),
      primeiro: lista.temAnterior() ? null : (lista.itens()[0]?.id ?? null),
    }),
    computation: (lido, anterior) =>
      lido.primeiro ?? (anterior?.source.chave === lido.chave ? anterior.value : null),
  });
  return {
    id: computed(() => escolhido() ?? maisRecente()),
    escolher: (calculoId: string): void => escolhido.set(calculoId),
  };
}
