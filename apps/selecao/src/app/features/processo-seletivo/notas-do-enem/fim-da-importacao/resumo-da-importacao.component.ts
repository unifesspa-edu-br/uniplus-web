import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SituacaoDaImportacaoDasNotasDto } from '@uniplus/shared-data/selecao';
import { TEXTOS } from './textos-do-fim-da-importacao';

/** Só totais: nada aqui identifica pessoa inscrita. */
@Component({
  selector: 'sel-resumo-da-importacao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumo-da-importacao.component.html',
  styleUrl: './fim-da-importacao.css',
})
export class ResumoDaImportacaoComponent {
  readonly resumo = input.required<SituacaoDaImportacaoDasNotasDto['resumo']>();
  protected readonly TEXTOS = TEXTOS;
}
