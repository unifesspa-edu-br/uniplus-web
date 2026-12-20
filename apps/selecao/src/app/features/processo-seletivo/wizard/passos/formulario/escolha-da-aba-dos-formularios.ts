import { computed, signal } from '@angular/core';
import { abaPelaTecla } from '../../../../../aba-pela-tecla';

/** O código da aba escolhida; vale a primeira aba quando a escolhida deixou de existir. */
export class EscolhaDaAbaDosFormularios {
  private readonly codigoEscolhido = signal('');
  readonly escolhida = this.codigoEscolhido.asReadonly();
  readonly ativa = computed(() => {
    const escolhida = this.escolhida();
    const abas = this.abas();
    return abas.some((aba) => aba.codigo === escolhida) ? escolhida : (abas[0]?.codigo ?? '');
  });

  constructor(private readonly abas: () => readonly { codigo: string; aba: string }[]) {}

  selecionar(codigo: string): void {
    this.codigoEscolhido.set(codigo);
  }

  /** Setas, Home e End trocam de aba e levam o foco a ela: só a aba ativa entra na ordem do Tab. */
  navegar(evento: KeyboardEvent, indice: number): void {
    const abas = this.abas();
    const destino = abaPelaTecla(evento.key, indice, abas.length);
    if (destino === null) return;
    evento.preventDefault();
    this.selecionar(abas[destino].codigo);
    document.getElementById(abas[destino].aba)?.focus();
  }
}
