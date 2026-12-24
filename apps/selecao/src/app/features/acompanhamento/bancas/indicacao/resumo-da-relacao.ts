import { computed, linkedSignal, type Signal } from '@angular/core';
import type { HttpResourceRequest } from '@angular/common/http';
import { useApiResource } from '@uniplus/shared-core/http';
import type { ResumoDasConvocacoesDto } from '@uniplus/shared-data/selecao';

interface Lido {
  readonly escopo: string;
  readonly resumo: ResumoDasConvocacoesDto | null;
}

/**
 * As quantidades por situação e as opções dos filtros. O último resumo lido fica em tela durante a
 * releitura, para o campo em uso não perder as opções nem o foco.
 */
export class ResumoDaRelacao {
  private readonly leitura;
  private readonly ultimo;

  constructor(escopo: Signal<string>, pedido: () => HttpResourceRequest) {
    // Outra conta não muda o pedido: é a leitura do escopo que faz pedir de novo.
    this.leitura = useApiResource<ResumoDasConvocacoesDto>(() => {
      escopo();
      return pedido();
    });
    this.ultimo = linkedSignal<Lido, ResumoDasConvocacoesDto | null>({
      source: () => ({ escopo: escopo(), resumo: this.leitura.data() }),
      computation: ({ escopo: atual, resumo }, anterior) =>
        resumo ?? (anterior?.source.escopo === atual ? anterior.value : null),
    });
  }

  readonly opcoes = computed(() => this.ultimo());
  readonly falhou = computed(
    () => this.leitura.problem() !== null || this.leitura.error() !== undefined,
  );
  /**
   * As situações continuam em tela quando a leitura falha, para continuarem filtrando; as
   * quantidades dela não valem para os filtros em uso.
   */
  readonly situacoes = computed(() => {
    const falhou = this.falhou();
    return (this.ultimo()?.situacoes ?? []).map(({ situacao, quantidade }) => ({
      situacao,
      quantidade: falhou ? undefined : quantidade,
    }));
  });

  /** Uma leitura em andamento pode ter partido antes do que se gravou: é cancelada. */
  reler(): void {
    this.leitura.reler();
  }
}
