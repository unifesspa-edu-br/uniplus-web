import { Signal, computed, linkedSignal } from '@angular/core';
import type { ListaPorCursor } from '@uniplus/shared-core/http';
import type { CalculoDaClassificacaoDoItem } from '@uniplus/shared-data/selecao';

interface LeituraDoMaisRecente {
  readonly chave: string | null;
  readonly primeiraLida: boolean;
  readonly primeiro: string | null;
}

function leituraDoMaisRecente(
  chave: string | null,
  lista: ListaPorCursor<CalculoDaClassificacaoDoItem>,
): LeituraDoMaisRecente {
  const naPrimeira = lista.cursores().anterior === null;
  return {
    chave,
    primeiraLida: naPrimeira && lista.situacao().estado === 'lido',
    primeiro: lista.itens()[0]?.id ?? null,
  };
}

/**
 * O mais recente da primeira página, que continua valendo enquanto a pessoa percorre as outras e
 * enquanto uma releitura não responde.
 */
function calculoMaisRecente(
  chave: Signal<string | null>,
  lista: ListaPorCursor<CalculoDaClassificacaoDoItem>,
): Signal<string | null> {
  return linkedSignal<LeituraDoMaisRecente, string | null>({
    source: () => leituraDoMaisRecente(chave(), lista),
    computation: (lido, anterior) => {
      if (lido.primeiraLida) return lido.primeiro;
      return anterior?.source.chave === lido.chave ? anterior.value : null;
    },
  });
}

/** A lista negada, não encontrada ou sem nenhum cálculo não deixa totais na tela. */
function semCalculoAMostrar(lista: ListaPorCursor<CalculoDaClassificacaoDoItem>): boolean {
  const { estado } = lista.situacao();
  if (estado !== 'lido') return estado === 'nao-encontrado' || estado === 'acesso-negado';
  return lista.cursores().anterior === null && lista.itens().length === 0;
}

/**
 * O cálculo cujos totais a tela mostra: o escolhido pela pessoa ou, sem escolha, o mais recente.
 * Criar em contexto de injeção.
 */
export function calculoEmTela(
  chave: Signal<string | null>,
  lista: ListaPorCursor<CalculoDaClassificacaoDoItem>,
) {
  const escolhido = linkedSignal<string | null, string | null>({
    source: chave,
    computation: () => null,
  });
  const maisRecente = calculoMaisRecente(chave, lista);
  return {
    id: computed(() => (semCalculoAMostrar(lista) ? null : (escolhido() ?? maisRecente()))),
    escolher: (calculoId: string): void => escolhido.set(calculoId),
  };
}
