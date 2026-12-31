import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
} from '@uniplus/shared-ui/components';

import { ComandosDaAgenda } from './comandos-da-agenda';
import type { LinhaDaSessao } from './linha-da-sessao';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { motivoParaAlterar, motivoParaIncluir } from './motivos-de-indisponibilidade';
import { recusaDaAgenda } from './recusas-da-agenda';

/** O que se faz numa sessão já agendada, para quem pode agendar. */
@Component({
  selector: 'sel-acoes-da-sessao',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, RecusaNoDialogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="table-responsive__pilha">
      @if (
        linha().sessao.acoes?.informarLinkDaEntrevista?.permitida ||
        linha().sessao.acoes?.informarLinkDaDiscussao?.permitida
      ) {
        <button
          type="button"
          class="btn btn--secondary btn--sm"
          [uiIndisponivelPeloMotivo]="outroLinkPendente() ? idDoMotivoDosLinks() : null"
          (click)="informarLinks()"
        >
          Informar link<span class="sr-only">, {{ linha().nome }}</span>
        </button>
        @if (outroLinkPendente()) {
          <p class="field__hint" [id]="idDoMotivoDosLinks()">
            Resolva o pedido pendente da outra sessão.
          </p>
        }
      }
      @if (linha().sessao.acoes?.tentarSalasDeNovo?.permitida) {
        @if (comandos.sessaoDasSalas() === linha().sessao.id) {
          <ui-recusa-no-dialogo
            [recusa]="recusaDasSalas()"
            [complemento]="comandos.envioDasSalas.aviso()"
            textoIncerto="Não sabemos se o pedido foi feito. Repita para saber o resultado."
          />
        }
        <button
          type="button"
          class="btn btn--secondary btn--sm"
          [uiIndisponivelPeloMotivo]="motivoDasSalas() ? idDoMotivoDasSalas() : null"
          (click)="comandos.tentarSalas(linha().sessao, linha().periodo)"
        >
          Tentar as salas de novo<span class="sr-only">, {{ linha().nome }}</span>
        </button>
        @if (motivoDasSalas(); as texto) {
          <p class="field__hint" [id]="idDoMotivoDasSalas()">{{ texto }}</p>
        }
      }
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

  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly idDoMotivoDosLinks = computed(
    () => `sel-links-${this.linha().sessao.id}-motivo`,
  );
  protected readonly outroLinkPendente = computed(() => {
    const pendente = this.comandos.envioDosLinks.pendente();
    return pendente !== null && pendente.alvo.sessao.id !== this.linha().sessao.id;
  });
  protected readonly recusaDasSalas = computed(() =>
    recusaDaAgenda(this.comandos.envioDasSalas.envio.recusa()),
  );
  protected readonly outraSessaoPendente = computed(() => {
    const retido = this.comandos.envioDasSalas.retido();
    return retido !== null && retido.sessao.id !== this.linha().sessao.id;
  });
  protected readonly idDoMotivoDasSalas = computed(
    () => `sel-salas-${this.linha().sessao.id}-motivo`,
  );
  protected readonly motivoDasSalas = computed(() => {
    if (this.comandos.envioDasSalas.envio.enviando()) return 'Aguarde o pedido terminar.';
    return this.outraSessaoPendente() ? 'Resolva o pedido pendente da outra sessão.' : null;
  });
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

  protected informarLinks(): void {
    if (!this.outroLinkPendente())
      this.comandos.abrir({ tipo: 'informar-links', sessao: this.linha().sessao });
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
