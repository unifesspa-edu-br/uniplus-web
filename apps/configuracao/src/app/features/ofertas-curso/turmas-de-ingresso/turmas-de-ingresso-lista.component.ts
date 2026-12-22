import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TurmaDeIngressoDto } from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  IconButtonComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { rotuloDoPeriodoDeIngresso } from './turma-de-ingresso-form';

export const ID_DO_CADASTRO_DE_TURMA = 'cfg-turmas-nova';
const MOTIVO = 'A lista de turmas está sendo atualizada.';

/** O painel com as turmas de ingresso de uma oferta, na ordem em que a API as devolve. */
@Component({
  selector: 'cfg-turmas-de-ingresso-lista',
  standalone: true,
  imports: [
    EmptyStateComponent,
    IconButtonComponent,
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './turmas-de-ingresso-lista.component.html',
})
export class TurmasDeIngressoListaComponent {
  readonly turmas = input.required<readonly TurmaDeIngressoDto[]>();
  /** Sem a permissão de manter ofertas, a lista é só de consulta. */
  readonly podeManter = input.required<boolean>();
  /** Há escrita em curso, ou a recarga que a segue ainda não terminou. */
  readonly gravando = input.required<boolean>();
  readonly carregando = input.required<boolean>();

  readonly cadastrar = output<void>();
  readonly editar = output<TurmaDeIngressoDto>();
  readonly remover = output<TurmaDeIngressoDto>();

  protected readonly periodo = rotuloDoPeriodoDeIngresso;
  protected readonly idDoCadastro = ID_DO_CADASTRO_DE_TURMA;
  protected readonly indisponivel = computed(() => this.carregando() || this.gravando());
  protected readonly motivo = computed(() => (this.indisponivel() ? MOTIVO : ''));

  protected acionarCadastro(): void {
    if (this.indisponivel()) return;
    this.cadastrar.emit();
  }

  protected acionarEditar(turma: TurmaDeIngressoDto): void {
    if (this.indisponivel()) return;
    this.editar.emit(turma);
  }

  protected acionarRemover(turma: TurmaDeIngressoDto): void {
    if (this.indisponivel()) return;
    this.remover.emit(turma);
  }
}
