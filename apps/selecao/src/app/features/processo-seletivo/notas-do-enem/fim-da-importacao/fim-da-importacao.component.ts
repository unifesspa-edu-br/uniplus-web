import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import type { EtapaDaImportacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { ConfirmacaoECalculoComponent } from './confirmacao-e-calculo.component';
import { ImpedimentosEAvisosComponent } from './impedimentos-e-avisos.component';
import { LeituraDaImportacao } from './leitura-da-importacao';
import { ResumoDaImportacaoComponent } from './resumo-da-importacao.component';
import { TEXTOS } from './textos-do-fim-da-importacao';

/**
 * O fim da importação das notas do ENEM: o resumo de todas as edições, o que impede confirmar, a
 * última confirmação e o cálculo da classificação que ela inicia.
 */
@Component({
  selector: 'sel-fim-da-importacao',
  standalone: true,
  imports: [
    AlertComponent,
    ConfirmacaoECalculoComponent,
    DateBrPipe,
    FalhaDeLeituraComponent,
    ImpedimentosEAvisosComponent,
    IndicadorDaLeituraDirective,
    ResumoDaImportacaoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fim-da-importacao.component.html',
  styleUrl: './fim-da-importacao.css',
})
export class FimDaImportacaoComponent {
  readonly etapa = input.required<EtapaDaImportacao>();
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  protected readonly TEXTOS = TEXTOS;
  protected readonly leitura = new LeituraDaImportacao(
    this.etapa,
    () => this.titulo()?.nativeElement,
  );

  protected atualizar(): void {
    if (!this.leitura.lendo()) this.leitura.atualizar();
  }
}
