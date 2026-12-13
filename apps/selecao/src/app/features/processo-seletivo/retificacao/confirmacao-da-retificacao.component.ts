import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';
import { ChangeDetectionStrategy, Component, inject, model, output } from '@angular/core';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { nomeDaData, nomeDaParte } from './campos-da-retificacao';
import { dataLegivelDaRetificacao } from './data-legivel-da-retificacao';
import { identidadeDoCiclo } from './ciclos-novos-da-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ResumoDasExigenciasAlteradasComponent } from './exigencias/resumo-das-exigencias-alteradas.component';
import { ResumoDasBancasAlteradasComponent } from './bancas/resumo-das-bancas-alteradas.component';
import type { DiferencaDasBancas } from './bancas/diferencas-das-bancas';

@Component({
  selector: 'sel-confirmacao-da-retificacao',
  standalone: true,
  imports: [
    ConfirmDialogComponent,
    ResumoDasExigenciasAlteradasComponent,
    ResumoDasBancasAlteradasComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-confirm-dialog
      [(visible)]="visivel"
      heading="Publicar retificação"
      message="Confira as alterações antes de publicar."
      confirmLabel="Publicar retificação"
      (confirmed)="confirmado.emit()"
    >
      @if (!preliminares.conferida()) {
        <p>A lista de resultados com recurso aberto não foi conferida.</p>
      }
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
      @if (publicacao.ciclos.disponiveis().length) {
        @if (publicacao.ciclos.marcados().length) {
          <p>Novos ciclos de recurso:</p>
          <ul class="u-list">
            @for (ciclo of publicacao.ciclos.marcados(); track identidadeDoCiclo(ciclo)) {
              <li class="quebra-palavra-longa">{{ ciclo.rotulo }}</li>
            }
          </ul>
        } @else {
          <p>Nenhum ciclo novo</p>
        }
      }
      <sel-resumo-das-exigencias-alteradas />
      <sel-resumo-das-bancas-alteradas (selecionado)="selecionarBanca($event)" />
      @if (publicacao.arquivos.anexos(); as anexos) {
        @if (anexos.length === 0) {
          <p><strong>A versão nova ficará sem anexos</strong></p>
        } @else {
          <p>Anexos da nova versão:</p>
          <ul class="u-list">
            @for (anexo of anexos; track $index) {
              <li class="quebra-palavra-longa">{{ anexo.nome }}</li>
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
  protected readonly preliminares = inject(LeituraDosPreliminaresAbertos);
  readonly visivel = model(false);
  readonly confirmado = output<void>();
  readonly bancaSelecionada = output<DiferencaDasBancas>();
  protected selecionarBanca(diferenca: DiferencaDasBancas): void {
    this.visivel.set(false);
    this.bancaSelecionada.emit(diferenca);
  }
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  protected readonly identidadeDoCiclo = identidadeDoCiclo;
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly nomeDaData = nomeDaData;
  protected readonly legivel = dataLegivelDaRetificacao;
}
