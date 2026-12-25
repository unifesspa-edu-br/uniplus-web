import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ConvocadoDaAvaliacaoBiopsicossocialDto } from '@uniplus/shared-data/selecao';

import { DeficienciasInformadasComponent } from '../lista-de-convocados/deficiencias-informadas.component';
import { NomeDaInscricaoComponent } from '../lista-de-convocados/nome-da-inscricao.component';

/** Os convocados da página numa tabela só de consulta; em tela estreita, um cartão por pessoa. */
@Component({
  selector: 'sel-tabela-dos-convocados',
  standalone: true,
  imports: [DeficienciasInformadasComponent, NomeDaInscricaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-dos-convocados.component.html',
  styles: `
    :host {
      display: block;
    }

    .table-responsive {
      overflow-wrap: anywhere;
    }
  `,
})
export class TabelaDosConvocadosComponent {
  readonly pessoas = input.required<readonly ConvocadoDaAvaliacaoBiopsicossocialDto[]>();
}
