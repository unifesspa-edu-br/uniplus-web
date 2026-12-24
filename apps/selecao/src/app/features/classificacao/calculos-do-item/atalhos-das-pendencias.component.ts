import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ItemDaClassificacao } from '@uniplus/shared-data/selecao';
import { causaDaRecusaDoCalculo } from '../causas-da-pendencia';
import { lerCausasDaPendencia } from '../causas-do-vocabulario';
import { rotaDoItem } from '../trilha-da-classificacao';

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
    } @else if (semNomes()) {
      <p><a [routerLink]="rota()">Ver inscrições com pendência</a></p>
    }
  `,
})
export class AtalhosDasPendenciasComponent {
  readonly codigos = input.required<readonly string[]>();
  readonly item = input.required<ItemDaClassificacao>();

  private readonly causas = computed(() => {
    const causas = this.codigos().map((codigo) => causaDaRecusaDoCalculo(codigo));
    return [...new Set(causas.filter((causa) => causa !== null))];
  });
  private readonly vocabulario = lerCausasDaPendencia(() => this.causas().length > 0);

  protected readonly atalhos = computed(() =>
    this.causas().flatMap((causa) => {
      const nome = this.vocabulario.rotuloDe(causa);
      return nome === null ? [] : [{ causa, nome }];
    }),
  );
  /** Sem o vocabulário não há nome de causa: sobra o caminho para a tela das pendências. */
  protected readonly semNomes = computed(
    () => this.causas().length > 0 && this.vocabulario.recurso.problem() !== null,
  );

  protected readonly rota = computed(() => {
    const { processoId, produtoId } = this.item();
    return [...rotaDoItem(processoId, produtoId), 'pendencias'];
  });
}
