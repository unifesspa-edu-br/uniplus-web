import { Injectable, computed, inject, signal } from '@angular/core';
import { isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import { VocabulariosDaApuracaoApi } from '@uniplus/shared-data/selecao';
import type { UiSelectOption } from '@uniplus/shared-ui/components';
import type { Observable } from 'rxjs';

type Opcao = { codigo: string; rotulo: string };
type Estado = 'pendente' | 'carregando' | 'pronto' | 'falhou';

@Injectable({ providedIn: 'root' })
export class VocabulariosDosFiltrosDaDecisao {
  private readonly api = inject(VocabulariosDaApuracaoApi);
  private readonly estadoSugestoes = signal<Estado>('pendente');
  private readonly estadoSituacoes = signal<Estado>('pendente');
  readonly sugestoes = signal<UiSelectOption[]>([]);
  readonly situacoes = signal<UiSelectOption[]>([]);
  readonly carregandoSugestoes = computed(() => this.estadoSugestoes() === 'carregando');
  readonly carregandoSituacoes = computed(() => this.estadoSituacoes() === 'carregando');
  readonly carregando = computed(
    () => this.estadoSugestoes() === 'carregando' || this.estadoSituacoes() === 'carregando',
  );
  readonly falhou = computed(
    () => this.estadoSugestoes() === 'falhou' || this.estadoSituacoes() === 'falhou',
  );

  constructor() {
    this.repetir();
  }

  repetir(): void {
    if (this.estadoSugestoes() === 'pendente' || this.estadoSugestoes() === 'falhou') {
      this.carregar(this.api.listarSugestoes(), this.sugestoes, this.estadoSugestoes);
    }
    if (this.estadoSituacoes() === 'pendente' || this.estadoSituacoes() === 'falhou') {
      this.carregar(this.api.listarSituacoesDoParecer(), this.situacoes, this.estadoSituacoes);
    }
  }

  private carregar(
    fonte: Observable<ApiResult<readonly Opcao[]>>,
    opcoes: typeof this.sugestoes,
    estado: typeof this.estadoSugestoes,
  ): void {
    estado.set('carregando');
    fonte.subscribe({
      next: (resultado) => this.receber(resultado, opcoes, estado),
      error: () => estado.set('falhou'),
    });
  }

  private receber(
    resultado: ApiResult<readonly Opcao[]>,
    opcoes: typeof this.sugestoes,
    estado: typeof this.estadoSugestoes,
  ): void {
    if (!isApiOk(resultado)) {
      estado.set('falhou');
      return;
    }
    opcoes.set(resultado.data.map((item) => ({ value: item.codigo, label: item.rotulo })));
    estado.set('pronto');
  }
}
