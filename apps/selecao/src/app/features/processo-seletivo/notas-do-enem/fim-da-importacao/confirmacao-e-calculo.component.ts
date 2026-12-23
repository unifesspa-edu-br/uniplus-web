import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  SituacaoDaClassificacaoDoItemCodigo,
  type SituacaoDaImportacaoDasNotasDto,
} from '@uniplus/shared-data/selecao';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { ORIENTACAO_DA_SITUACAO, TEXTOS } from './textos-do-fim-da-importacao';

/** A última confirmação, se ela ainda vale, e a situação do cálculo que ela inicia. */
@Component({
  selector: 'sel-confirmacao-e-calculo',
  standalone: true,
  imports: [DateBrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmacao-e-calculo.component.html',
  styleUrl: './fim-da-importacao.css',
})
export class ConfirmacaoECalculoComponent {
  readonly situacao = input.required<SituacaoDaImportacaoDasNotasDto>();
  protected readonly TEXTOS = TEXTOS;

  /** Sem confirmação valendo, só um cálculo já gravado tem o que dizer. */
  protected readonly calculo = computed(() => {
    const { confirmacao, calculo } = this.situacao();
    const { codigo, rotulo } = calculo.situacao;
    const calculada = codigo === SituacaoDaClassificacaoDoItemCodigo.CALCULADA;
    if (confirmacao?.vale !== true && !calculada)
      return { rotulo: TEXTOS.calculoDepoisDaConfirmacao, orientacao: undefined };
    return { rotulo, orientacao: ORIENTACAO_DA_SITUACAO[codigo] };
  });
}
