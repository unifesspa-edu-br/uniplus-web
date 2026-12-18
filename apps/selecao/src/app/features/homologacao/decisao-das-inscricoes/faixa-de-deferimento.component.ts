import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'sel-faixa-de-deferimento',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './faixa-de-deferimento.component.html',
})
export class FaixaDeDeferimentoComponent {
  readonly quantidadeNaPagina = input.required<number>();
  readonly totalDoFiltro = input.required<number | null>();
  readonly filtroPermiteTodas = input.required<boolean>();
  readonly carregando = input.required<boolean>();
  readonly deferirPagina = output<void>();
  readonly deferirTodas = output<void>();
  protected formatar(quantidade: number): string {
    return quantidade.toLocaleString('pt-BR');
  }
}
