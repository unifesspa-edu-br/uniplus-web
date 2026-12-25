import { computed, linkedSignal, type Signal } from '@angular/core';
import { buscaAposPausaNaDigitacao } from '@uniplus/shared-ui/components';

/** O que a API aceita como termo da busca. */
export const MINIMO_DA_BUSCA = 3;
export const MAXIMO_DA_BUSCA = 100;

interface Digitacao {
  readonly digitada: string;
  readonly pausada: string;
}

/** A busca e os filtros de uma lista de convocados. Outro escopo começa sem nenhum. */
export class FiltrosComBusca<Campo extends string> {
  private readonly escolhidos = linkedSignal<string, Partial<Record<Campo, string>>>({
    source: () => this.escopo(),
    computation: () => ({}),
  });
  /** O que está escrito no campo da busca. */
  readonly digitada = linkedSignal<string, string>({
    source: () => this.escopo(),
    computation: () => '',
  });
  private readonly pausada = buscaAposPausaNaDigitacao(computed(() => this.digitada()));

  /**
   * O termo que se envia. Apagar vale na hora, e depois disso o termo anterior não volta: só vale a
   * pausa nova, ou a que repete o que está escrito.
   */
  readonly busca = linkedSignal<Digitacao, string>({
    source: () => ({ digitada: this.digitada().trim(), pausada: this.pausada() }),
    computation: ({ digitada, pausada }, anterior) => {
      if (digitada.length < MINIMO_DA_BUSCA) return '';
      const mudou = digitada === pausada || pausada !== anterior?.source.pausada;
      if (!mudou) return anterior?.value ?? '';
      return pausada.length < MINIMO_DA_BUSCA ? '' : pausada;
    },
  });

  readonly emUso = computed(() => this.busca() !== '' || Object.keys(this.escolhidos()).length > 0);

  constructor(private readonly escopo: Signal<string>) {}

  valor(campo: Campo): string | null {
    return this.escolhidos()[campo] ?? null;
  }

  definir(campo: Campo, valor: string | null): void {
    const escolhidos = { ...this.escolhidos() };
    if (valor) escolhidos[campo] = valor;
    else delete escolhidos[campo];
    this.escolhidos.set(escolhidos);
  }

  limpar(): void {
    this.escolhidos.set({});
    this.digitada.set('');
  }
}
