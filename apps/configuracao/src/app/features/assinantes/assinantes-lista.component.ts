import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AssinanteDto } from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  IconButtonComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { aguardaAceite, rotuloDoAceite } from './rotulos-do-assinante';

export const ID_DO_CADASTRO_DE_ASSINANTE = 'cfg-assinantes-novo';
export const ID_DO_TITULO_DA_LISTA = 'cfg-assinantes-list-title';
const MOTIVO = 'A lista de assinantes está sendo atualizada.';

/** Os assinantes de uma unidade, na ordem em que a API os devolve. */
@Component({
  selector: 'cfg-assinantes-lista',
  standalone: true,
  imports: [
    EmptyStateComponent,
    IconButtonComponent,
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assinantes-lista.component.html',
})
export class AssinantesListaComponent {
  readonly assinantes = input.required<readonly AssinanteDto[]>();
  /** Há escrita em curso, ou a recarga que a segue ainda não terminou. */
  readonly gravando = input.required<boolean>();
  readonly carregando = input.required<boolean>();

  readonly cadastrar = output<void>();
  readonly reenviar = output<AssinanteDto>();

  protected readonly aceite = rotuloDoAceite;
  protected readonly aguardaAceite = aguardaAceite;
  protected readonly idDoCadastro = ID_DO_CADASTRO_DE_ASSINANTE;
  protected readonly idDoTitulo = ID_DO_TITULO_DA_LISTA;
  protected readonly indisponivel = computed(() => this.carregando() || this.gravando());
  protected readonly motivo = computed(() => (this.indisponivel() ? MOTIVO : ''));

  protected acionarCadastro(): void {
    if (!this.indisponivel()) this.cadastrar.emit();
  }

  protected acionarReenvio(assinante: AssinanteDto): void {
    if (!this.indisponivel()) this.reenviar.emit(assinante);
  }
}
