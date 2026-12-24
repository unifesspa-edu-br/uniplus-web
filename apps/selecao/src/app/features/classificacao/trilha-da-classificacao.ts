import { DestroyRef, computed, effect, inject, type Signal } from '@angular/core';
import { useApiResource, type ApiResult } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  produtosPrevistosRequest,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import type { UiShellBreadcrumbItem } from '@uniplus/shared-ui/shell';

import { TrilhaContextual } from '../../trilha-contextual';
import { comRecusaNaTela } from './recusa-e-falha-da-consulta';

/** O nome do processo na resposta dos itens previstos; `null` enquanto não houver ou na recusa. */
export function nomeDosPrevistos(
  resultado: ApiResult<ProdutosPrevistosDoProcessoDto> | undefined,
): string | null {
  return resultado?.ok ? resultado.data.nomeDoProcesso : null;
}

/** Para a tela que não lê os itens previstos. Só se chama na construção do componente. */
export function lerNomeDoProcesso(processoId: Signal<string>): Signal<string | null> {
  const basePath = inject(SELECAO_BASE_PATH);
  const previstos = useApiResource<ProdutosPrevistosDoProcessoDto>(() =>
    comRecusaNaTela(produtosPrevistosRequest(processoId(), basePath)),
  );
  return computed(() => nomeDosPrevistos(previstos.value()));
}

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
export function acompanharTrilha(
  nomeDoProcesso: Signal<string | null>,
  niveis: () => readonly UiShellBreadcrumbItem[],
): void {
  const trilha = inject(TrilhaContextual);
  effect(() =>
    trilha.definir([
      { label: 'Início', routerLink: '/' },
      { label: nomeDoProcesso() ?? 'Processo seletivo' },
      ...niveis(),
    ]),
  );
  inject(DestroyRef).onDestroy(() => trilha.limpar());
}
