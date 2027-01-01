import { Signal, computed } from '@angular/core';
import {
  motivoDaRecusa,
  type ListaPorCursor,
  type SituacaoDaLista,
} from '@uniplus/shared-core/http';
import {
  acompanharLeitura,
  type LeituraAcompanhada,
  type LeituraDaTela,
  type SituacaoDaLeitura,
} from '@uniplus/shared-ui/components';

/** O que a API recusou não se repete. */
const RECUSAS: readonly SituacaoDaLeitura[] = ['nao-encontrada', 'acesso-negado'];

const SITUACAO_DA_LEITURA: Readonly<Record<SituacaoDaLista['estado'], SituacaoDaLeitura>> = {
  lendo: 'lendo',
  'nao-encontrado': 'nao-encontrada',
  'acesso-negado': 'acesso-negado',
  falha: 'falha',
  lido: 'lida',
};

export interface ListaNaTela {
  readonly leitura: LeituraDaTela;
  /** Há página para mostrar. A negação de acesso tira da tela o que já se leu. */
  readonly exibida: Signal<boolean>;
  readonly temAnterior: Signal<boolean>;
  readonly temProxima: Signal<boolean>;
}

/**
 * Chamar em contexto de injeção. Toda resposta atendida traz cabeçalhos: sem eles, nenhuma página
 * chegou.
 */
export function acompanharListaNaTela<T>(
  lista: ListaPorCursor<T>,
  destino: () => HTMLElement | null | undefined,
  registro?: Signal<string | null>,
): ListaNaTela {
  const situacao = computed(() => SITUACAO_DA_LEITURA[lista.situacao().estado]);
  const recusada = computed(() => RECUSAS.includes(situacao()));
  const motivo = computed(() => motivoDaLista(lista));
  return {
    leitura: { situacao, motivo, falha: falhaDaLista(lista, recusada, destino, registro) },
    exibida: computed(() => lista.cabecalhos() !== null && !recusada()),
    temAnterior: computed(() => lista.cursores().anterior !== null),
    temProxima: computed(() => lista.cursores().proximo !== null),
  };
}

function falhaDaLista<T>(
  lista: ListaPorCursor<T>,
  recusada: Signal<boolean>,
  destino: () => HTMLElement | null | undefined,
  registro?: Signal<string | null>,
): LeituraAcompanhada {
  return acompanharLeitura({
    falha: computed(() => mensagemDaLista(lista.situacao())),
    pendente: lista.carregando,
    recarregar: () => lista.tentarNovamente(),
    registro,
    destino,
    recusada,
  });
}

function mensagemDaLista(situacao: SituacaoDaLista): string | null {
  return situacao.estado === 'falha' ? situacao.mensagem : null;
}

function motivoDaLista<T>(lista: ListaPorCursor<T>): string {
  const problema = lista.problem();
  return problema === null ? '' : motivoDaRecusa(problema);
}
