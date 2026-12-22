import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TurmaDeIngressoDto } from '@uniplus/shared-data/configuracao';
import { EmptyStateComponent } from '@uniplus/shared-ui/components';
import { rotuloDoPeriodoDeIngresso } from './turma-de-ingresso-form';

/** O painel com as turmas de ingresso de uma oferta, na ordem em que a API as devolve. */
@Component({
  selector: 'cfg-turmas-de-ingresso-lista',
  standalone: true,
  imports: [EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './turmas-de-ingresso-lista.component.html',
})
export class TurmasDeIngressoListaComponent {
  readonly turmas = input.required<readonly TurmaDeIngressoDto[]>();

  protected readonly periodo = rotuloDoPeriodoDeIngresso;
}
