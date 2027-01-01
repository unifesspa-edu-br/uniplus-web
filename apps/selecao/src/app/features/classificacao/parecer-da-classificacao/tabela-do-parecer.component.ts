import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { EmptyStateComponent, TagComponent } from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import type { LinhaDoParecer } from './linha-do-parecer';

@Component({
  selector: 'sel-tabela-do-parecer',
  standalone: true,
  imports: [EmptyStateComponent, TagComponent, DateBrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-do-parecer.component.html',
  styleUrl: './tabela-do-parecer.component.css',
})
export class TabelaDoParecerComponent {
  readonly linhas = input.required<readonly LinhaDoParecer[]>();
  readonly carregando = input.required<boolean>();
  /** A lista respondeu: só então a falta de linhas quer dizer que não há inscrições. */
  readonly lida = input.required<boolean>();
  readonly filtrada = input.required<boolean>();
  readonly mostraAcoes = input.required<boolean>();
  readonly impedimento = input.required<string | null>();
  readonly idDoEstado = input.required<string>();
  readonly darParecer = output<LinhaDoParecer>();
  readonly lerInscricao = output<LinhaDoParecer>();
  readonly mostrarTodas = output<void>();

  protected bloqueio(): string | null {
    return this.impedimento() ?? (this.carregando() ? this.idDoEstado() : null);
  }

  protected pedirParecer(linha: LinhaDoParecer): void {
    if (this.bloqueio() === null) this.darParecer.emit(linha);
  }
}
