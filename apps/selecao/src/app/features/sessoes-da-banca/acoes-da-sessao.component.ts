import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import { ComandosDaAgenda } from './comandos-da-agenda';
import type { LinhaDaSessao } from './linha-da-sessao';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { motivoParaIncluir } from './motivos-de-indisponibilidade';

/** O que se faz numa sessão já agendada, para quem pode agendar. */
@Component({
  selector: 'sel-acoes-da-sessao',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="table-responsive__pilha">
      <button
        type="button"
        class="btn btn--secondary btn--sm"
        [uiIndisponivelPeloMotivo]="motivo() ? idDoMotivo() : null"
        (click)="incluir()"
      >
        Incluir pessoas<span class="sr-only">, {{ linha().nome }}</span>
      </button>
      @if (motivo(); as texto) {
        <p class="field__hint" [id]="idDoMotivo()">{{ texto }}</p>
      }
    </div>
  `,
})
export class AcoesDaSessaoComponent {
  readonly linha = input.required<LinhaDaSessao>();

  private readonly comandos = inject(ComandosDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  protected readonly motivo = computed(() =>
    motivoParaIncluir(this.marcacao.pessoas(), this.linha().sessao),
  );
  protected readonly idDoMotivo = computed(() => `sel-incluir-${this.linha().sessao.id}`);

  protected incluir(): void {
    const { sessao } = this.linha();
    if (this.motivo() === null) this.comandos.abrir({ tipo: 'incluir', sessao });
  }
}
