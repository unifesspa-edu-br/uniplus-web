import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import { ComandosDaAgenda } from './comandos-da-agenda';
import type { LinhaDaSessao } from './linha-da-sessao';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { motivoParaAlterar, motivoParaIncluir } from './motivos-de-indisponibilidade';

/** O que se faz numa sessão já agendada, para quem pode agendar. */
@Component({
  selector: 'sel-acoes-da-sessao',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="table-responsive__pilha">
      @if (podeAgendar()) {
        <button
          type="button"
          class="btn btn--secondary btn--sm"
          [uiIndisponivelPeloMotivo]="motivoDeNaoAlterar() ? idDoMotivoDeAlterar() : null"
          (click)="alterar()"
        >
          Alterar<span class="sr-only">, {{ linha().nome }}</span>
        </button>
        @if (motivoDeNaoAlterar(); as texto) {
          <p class="field__hint" [id]="idDoMotivoDeAlterar()">{{ texto }}</p>
        }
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
      }
      @if (linha().sessao.registrarPresenca; as acao) {
        <button
          type="button"
          class="btn btn--secondary btn--sm"
          [uiIndisponivelPeloMotivo]="!acao.permitida ? idDoMotivoDePresenca() : null"
          (click)="registrar()"
        >
          Registrar presença<span class="sr-only">, {{ linha().nome }}</span>
        </button>
        @if (!acao.permitida) {
          <p class="field__hint" [id]="idDoMotivoDePresenca()">{{ acao.motivo }}</p>
        }
      }
    </div>
  `,
})
export class AcoesDaSessaoComponent {
  readonly linha = input.required<LinhaDaSessao>();
  readonly podeAgendar = input(false);

  private readonly comandos = inject(ComandosDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  protected readonly motivoDeNaoAlterar = computed(() => motivoParaAlterar(this.linha().sessao));
  protected readonly idDoMotivoDeAlterar = computed(
    () => `sel-alterar-${this.linha().sessao.id}-motivo`,
  );
  protected readonly motivo = computed(() =>
    motivoParaIncluir(this.marcacao.pessoas(), this.linha().sessao),
  );
  protected readonly idDoMotivo = computed(() => `sel-incluir-${this.linha().sessao.id}`);
  protected readonly idDoMotivoDePresenca = computed(
    () => `sel-presenca-${this.linha().sessao.id}-motivo`,
  );

  protected alterar(): void {
    const { sessao } = this.linha();
    if (this.motivoDeNaoAlterar() === null) this.comandos.abrir({ tipo: 'alterar', sessao });
  }

  protected incluir(): void {
    const { sessao } = this.linha();
    if (this.motivo() === null) this.comandos.abrir({ tipo: 'incluir', sessao });
  }

  protected registrar(): void {
    const { sessao } = this.linha();
    if (sessao.registrarPresenca?.permitida) this.comandos.abrir({ tipo: 'registrar', sessao });
  }
}
