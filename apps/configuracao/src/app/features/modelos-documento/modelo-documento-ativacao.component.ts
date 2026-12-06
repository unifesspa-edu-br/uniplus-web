import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import type { ModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';

@Component({
  selector: 'cfg-modelo-documento-ativacao',
  imports: [ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-confirm-dialog
      [(visible)]="aberto"
      heading="Ativar modelo"
      [message]="mensagem()"
      confirmLabel="Ativar"
      (confirmed)="confirmar.emit()"
    />
  `,
})
export class ModeloDocumentoAtivacaoComponent {
  readonly aberto = model(false);
  readonly modeloAtivo = input<ModeloDeDocumentoDto | null>(null);
  readonly confirmar = output<void>();
  protected readonly mensagem = computed(() => {
    const ativo = this.modeloAtivo();
    return ativo
      ? `Ao ativar este modelo, o modelo ${ativo.nome} será inativado. Deseja continuar?`
      : 'Não há outro modelo ativo para este tipo de documento. Deseja ativar este modelo?';
  });
}
