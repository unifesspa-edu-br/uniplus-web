import { linkedSignal, type Signal } from '@angular/core';
import type { AnaliseComBancasDto } from '@uniplus/shared-data/selecao';

interface FonteDaLista {
  /** O processo e a fase consultados: a lista de um não vale no outro. */
  readonly chave: string;
  readonly lidas: readonly AnaliseComBancasDto[] | null;
  /** A API negou o acesso ou não achou a fase. */
  readonly recusada: boolean;
}

/**
 * A última lista lida continua na tela enquanto uma releitura falha, para não se perder o que está
 * aberto nela. A recusa da API e a troca de processo ou de fase a descartam.
 */
export function ultimaListaLida(sinais: {
  readonly [Campo in keyof FonteDaLista]: Signal<FonteDaLista[Campo]>;
}): Signal<readonly AnaliseComBancasDto[]> {
  return linkedSignal<FonteDaLista, readonly AnaliseComBancasDto[]>({
    source: () => ({
      chave: sinais.chave(),
      lidas: sinais.lidas(),
      recusada: sinais.recusada(),
    }),
    computation: ({ chave, lidas, recusada }, anterior) => {
      if (lidas !== null) return lidas;
      return anterior?.source.chave === chave && !recusada ? anterior.value : [];
    },
  });
}
