import { ChangeDetectionStrategy, Component, inject, model, output } from '@angular/core';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { nomeDaData, nomeDaParte } from './campos-da-retificacao';
import { dataLegivelDaRetificacao } from './data-legivel-da-retificacao';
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
        <ul class="u-list">
          @for (alteracao of publicacao.alteracoes(); track $index) {
            <li>
              {{ nomeDaParte(alteracao) }}, {{ nomeDaData(alteracao.campo) }}:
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
          <ul class="u-list">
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
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly nomeDaData = nomeDaData;
  protected readonly legivel = dataLegivelDaRetificacao;
}
