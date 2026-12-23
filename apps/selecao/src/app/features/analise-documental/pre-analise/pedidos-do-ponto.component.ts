import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { PedidoDeReenvioFeitoDto } from '@uniplus/shared-data/selecao';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import type { PontoEnviado } from '../cadastro/ponto-enviado';
import {
  deixaDeOferecer,
  impedimentosDoPonto,
  motivosDoDocumento,
  motivosGeraisDoPedido,
} from './impedimentos-da-pre-analise';
import { momentoEmBelem } from './momento';
import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';

let semente = 0;

/** Os pedidos de reenvio de um documento ou dado e o botão de fazer outro. */
@Component({
  selector: 'sel-pedidos-do-ponto',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ponto().pedidos.length > 0) {
      <ul class="u-list" [attr.aria-label]="'Pedidos de reenvio: ' + ponto().titulo">
        @for (pedido of ponto().pedidos; track pedido.itemDoPedidoId) {
          <li>
            <p>Reenvio pedido em {{ momento(pedido.pedidoEm) }}: {{ pedido.explicacao }}</p>
            <p class="field__hint">{{ retorno(pedido) }}</p>
          </li>
        }
      </ul>
    }
    @if (oferecido()) {
      <div>
        <button
          type="button"
          class="btn btn--secondary btn--sm"
          [attr.aria-label]="'Pedir reenvio: ' + ponto().titulo"
          [uiIndisponivelPeloMotivo]="idDoMotivo()"
          (click)="pedir()"
        >
          Pedir reenvio
        </button>
      </div>
      @if (motivosProprios().length > 0) {
        <p class="field__hint" [id]="idProprio">{{ motivosProprios().join(' ') }}</p>
      }
    }
  `,
})
export class PedidosDoPontoComponent {
  readonly ponto = input.required<PontoEnviado>();
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly preparo = inject(PedidoDeReenvioEmPreparo);
  protected readonly momento = momentoEmBelem;
  protected readonly idProprio = `motivo-do-pedido-de-reenvio-${++semente}`;
  private readonly preAnalise = computed(() => this.leitura.cadastro()?.preAnalise);
  protected readonly oferecido = computed(() => {
    const pre = this.preAnalise();
    const { formularioCodigo, itemId, dadoCodigo } = this.ponto();
    if (!pre || !formularioCodigo || !(itemId || dadoCodigo)) return false;
    return !deixaDeOferecer(impedimentosDoPonto(pre.impedimentosDoPedido, itemId));
  });
  protected readonly motivosProprios = computed(() => {
    const pre = this.preAnalise();
    return pre ? motivosDoDocumento(pre, this.ponto().itemId) : [];
  });
  protected readonly idDoMotivo = computed(() => {
    if (this.motivosProprios().length > 0) return this.idProprio;
    const pre = this.preAnalise();
    const geral = pre !== undefined && motivosGeraisDoPedido(pre).length > 0;
    return geral ? this.preparo.idDoMotivoGeral : null;
  });

  protected retorno({ reenviadoEm }: PedidoDeReenvioFeitoDto): string {
    if (reenviadoEm) return `Reenviado em ${momentoEmBelem(reenviadoEm)}.`;
    const fim = this.preAnalise()?.fimDoPrazo;
    return fim
      ? `Ainda sem reenvio. Prazo para reenviar: ${momentoEmBelem(fim)}.`
      : 'Ainda sem reenvio.';
  }

  protected pedir(): void {
    if (this.idDoMotivo() === null) this.preparo.abrir(this.ponto());
  }
}
