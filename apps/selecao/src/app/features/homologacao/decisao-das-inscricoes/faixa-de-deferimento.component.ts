import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { bloqueioComMotivo } from '../../processo-seletivo/wizard/shared/bloqueio-com-motivo';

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
  readonly idDoEstado = input.required<string>();
  protected readonly bloqueioDaPagina = bloqueioComMotivo([
    { ativa: () => this.carregando(), valor: () => this.idDoEstado() },
    { ativa: () => this.quantidadeNaPagina() === 0, valor: 'nenhuma-decisao-na-pagina' },
  ]);
  protected readonly bloqueioDeTodas = bloqueioComMotivo([
    { ativa: () => this.carregando(), valor: () => this.idDoEstado() },
  ]);
  readonly deferirPagina = output<void>();
  readonly deferirTodas = output<void>();
  protected pedirDeferirPagina(): void {
    if (!this.bloqueioDaPagina.bloqueado()) this.deferirPagina.emit();
  }
  protected pedirDeferirTodas(): void {
    if (!this.bloqueioDeTodas.bloqueado()) this.deferirTodas.emit();
  }
  protected formatar(quantidade: number): string {
    return quantidade.toLocaleString('pt-BR');
  }
}
