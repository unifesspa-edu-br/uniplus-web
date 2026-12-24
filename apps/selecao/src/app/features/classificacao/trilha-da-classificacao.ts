import { DestroyRef, effect, inject } from '@angular/core';
import type { UiShellBreadcrumbItem } from '@uniplus/shared-ui/shell';

import { TrilhaContextual } from '../../trilha-contextual';

/** O nível "Classificação" da trilha, que leva aos itens do processo. */
export function nivelDaClassificacao(processoId: string): UiShellBreadcrumbItem {
  return {
    label: 'Classificação',
    routerLink: ['/processo-seletivo', processoId, 'classificacao'],
  };
}

/** A tela dos cálculos de um item. */
export function rotaDoItem(processoId: string, produtoId: string): string[] {
  return ['/processo-seletivo', processoId, 'classificacao', produtoId];
}

/** O nível do item, que leva aos cálculos dele. */
export function nivelDoCalculo(processoId: string, produtoId: string): UiShellBreadcrumbItem {
  return {
    label: 'Cálculo da classificação',
    routerLink: rotaDoItem(processoId, produtoId),
  };
}

/** Dá ao shell a trilha da tela enquanto ela está aberta. Só se chama na construção do componente. */
export function acompanharTrilha(niveis: () => readonly UiShellBreadcrumbItem[]): void {
  const trilha = inject(TrilhaContextual);
  effect(() =>
    trilha.definir([
      { label: 'Início', routerLink: '/' },
      { label: 'Processo seletivo' },
      ...niveis(),
    ]),
  );
  inject(DestroyRef).onDestroy(() => trilha.limpar());
}
