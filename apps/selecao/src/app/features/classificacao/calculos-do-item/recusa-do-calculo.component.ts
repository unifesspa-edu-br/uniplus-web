import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ItemDaClassificacao } from '@uniplus/shared-data/selecao';
import { recusaVista } from '../../../envio-de-comando/causas-da-recusa';
import type { RecusaDoComando } from '../../../envio-de-comando/envio-do-comando';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import { CAUSAS_DA_PENDENCIA, causaDaRecusaDoCalculo } from '../causas-da-pendencia';

const MENSAGENS_DA_API = { prefixos: [], textos: {} };

/**
 * A recusa do pedido de cálculo: todas as causas, na ordem da API, e um caminho para as
 * inscrições de cada causa que tem lista.
 */
@Component({
  selector: 'sel-recusa-do-calculo',
  standalone: true,
  imports: [RecusaNoDialogoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sel-recusa-no-dialogo [recusa]="vista()" />
    @if (atalhos().length > 0) {
      <ul class="u-list">
        @for (atalho of atalhos(); track atalho.causa) {
          <li>
            <a [routerLink]="rotaDasPendencias()" [queryParams]="{ causa: atalho.causa }">
              Ver inscrições: {{ atalho.nome }}
            </a>
          </li>
        }
      </ul>
    }
  `,
})
export class RecusaDoCalculoComponent {
  readonly recusa = input.required<RecusaDoComando | null>();
  readonly item = input.required<ItemDaClassificacao>();

  protected readonly vista = computed(() => recusaVista(this.recusa(), {}, MENSAGENS_DA_API));

  protected readonly atalhos = computed(() => {
    const causas = this.vista()
      .gerais.map((geral) => causaDaRecusaDoCalculo(geral.codigo))
      .filter((causa) => causa !== null);
    return [...new Set(causas)].map((causa) => ({ causa, nome: CAUSAS_DA_PENDENCIA[causa].nome }));
  });

  protected readonly rotaDasPendencias = computed(() => [
    '/processo-seletivo',
    this.item().processoId,
    'classificacao',
    this.item().produtoId,
    'pendencias',
  ]);
}
