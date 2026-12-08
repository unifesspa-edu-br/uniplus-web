import { ChangeDetectionStrategy, Component, inject, model, output } from '@angular/core';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { instanteLegivelComSegundos } from '../wizard/shared/fuso-institucional';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';

@Component({
  selector: 'sel-confirmacao-da-retificacao',
  standalone: true,
  imports: [ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-confirm-dialog
      [(visible)]="visivel"
      heading="Publicar retificação"
      message="Confira as alterações antes de publicar."
      confirmLabel="Publicar retificação"
      (confirmed)="confirmado.emit()"
    >
      @if (publicacao.alteracoes().length === 0) {
        <p><strong>Nenhuma data muda nesta retificação</strong></p>
      } @else {
        <ul>
          @for (alteracao of publicacao.alteracoes(); track $index) {
            <li>
              {{ alteracao.parte === 'fase' ? 'Fase' : 'Etapa' }} {{ alteracao.nome }},
              {{ alteracao.campo === 'inicio' ? 'início' : 'fim' }}:
              {{ legivel(alteracao.antes) }} → {{ legivel(alteracao.depois) }}
            </li>
          }
        </ul>
      }
      @if (publicacao.arquivos.anexos(); as anexos) {
        @if (anexos.length === 0) {
          <p><strong>A versão nova ficará sem anexos</strong></p>
        } @else {
          <p>Anexos da nova versão:</p>
          <ul>
            @for (anexo of anexos; track $index) {
              <li>{{ anexo.nome }}</li>
            }
          </ul>
        }
      } @else {
        <p>Os anexos da versão vigente serão mantidos.</p>
      }
    </ui-confirm-dialog>
  `,
})
export class ConfirmacaoDaRetificacaoComponent {
  readonly visivel = model(false);
  readonly confirmado = output<void>();
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  protected legivel(valor: string | null | undefined): string {
    return valor == null ? 'sem data' : instanteLegivelComSegundos(valor);
  }
}
