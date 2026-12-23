import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ItemDaClassificacao } from '@uniplus/shared-data/selecao';
import { CAUSAS_DA_PENDENCIA, causaDaRecusaDoCalculo } from '../causas-da-pendencia';

/** Um link para as inscrições de cada causa, entre os códigos recebidos, que tem lista delas. */
@Component({
  selector: 'sel-atalhos-das-pendencias',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (atalhos().length > 0) {
      <ul class="u-list">
        @for (atalho of atalhos(); track atalho.causa) {
          <li>
            <a [routerLink]="rota()" [queryParams]="{ causa: atalho.causa }">
              Ver inscrições: {{ atalho.nome }}
            </a>
          </li>
        }
      </ul>
    }
  `,
})
export class AtalhosDasPendenciasComponent {
  readonly codigos = input.required<readonly string[]>();
  readonly item = input.required<ItemDaClassificacao>();

  protected readonly atalhos = computed(() => {
    const causas = this.codigos()
      .map((codigo) => causaDaRecusaDoCalculo(codigo))
      .filter((causa) => causa !== null);
    return [...new Set(causas)].map((causa) => ({ causa, nome: CAUSAS_DA_PENDENCIA[causa].nome }));
  });

  protected readonly rota = computed(() => [
    '/processo-seletivo',
    this.item().processoId,
    'classificacao',
    this.item().produtoId,
    'pendencias',
  ]);
}
