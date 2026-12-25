import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  CampoDeDataEHoraComponent,
  MENSAGEM_DE_DATA_INCOMPLETA,
} from '@uniplus/shared-ui/components';

import type { FormularioDoPeriodo } from './formulario-da-banca';
import {
  FALTA_A_CHAMADA,
  FALTA_O_INICIO,
  FALTA_O_TERMINO,
  TERMINO_ANTES_DO_INICIO,
  TEXTO_DOS_PERIODOS,
} from './textos-do-cadastro';

let semente = 0;

/** As faixas em que a banca trabalha. Quem hospeda é dono da lista: aqui só se pede a mudança. */
@Component({
  selector: 'sel-periodos-de-trabalho',
  imports: [CampoDeDataEHoraComponent, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './periodos-de-trabalho.component.html',
  styleUrl: './periodos-de-trabalho.component.css',
})
export class PeriodosDeTrabalhoComponent {
  readonly periodos = input.required<readonly FormularioDoPeriodo[]>();
  readonly organizadaEmChamadas = input.required<boolean>();
  /** A pessoa já tentou enviar: os erros de preenchimento aparecem. */
  readonly conferido = input.required<boolean>();

  readonly adicionar = output<void>();
  readonly remover = output<number>();

  protected readonly textoDosPeriodos = TEXTO_DOS_PERIODOS;
  protected readonly idBase = `sel-periodos-${++semente}`;

  protected erroDaChamada(periodo: FormularioDoPeriodo): string {
    return this.conferido() && periodo.controls.chamada.invalid ? FALTA_A_CHAMADA : '';
  }

  protected erroDoInicio({ controls }: FormularioDoPeriodo): string {
    if (!this.conferido() || controls.inicio.valid) return '';
    return controls.inicio.hasError('incompleta') ? MENSAGEM_DE_DATA_INCOMPLETA : FALTA_O_INICIO;
  }

  protected erroDoTermino(periodo: FormularioDoPeriodo): string {
    const { termino } = periodo.controls;
    if (!this.conferido()) return '';
    if (termino.hasError('incompleta')) return MENSAGEM_DE_DATA_INCOMPLETA;
    if (termino.invalid) return FALTA_O_TERMINO;
    return periodo.hasError('terminoAntesDoInicio') ? TERMINO_ANTES_DO_INICIO : '';
  }
}
