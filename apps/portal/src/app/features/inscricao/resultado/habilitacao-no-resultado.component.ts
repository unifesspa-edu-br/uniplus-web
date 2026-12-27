import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SituacaoDaAnaliseDaPessoaCodigo } from '@uniplus/shared-data/selecao';
import type { ResultadoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { MotivoNoResultadoComponent } from './motivo-no-resultado.component';

@Component({
  selector: 'ptl-habilitacao-no-resultado',
  imports: [MotivoNoResultadoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './habilitacao-no-resultado.component.html',
})
export class HabilitacaoNoResultadoComponent {
  readonly habilitacao = input.required<NonNullable<ResultadoDaInscricaoDto['habilitacao']>>();
  protected readonly indeferida = SituacaoDaAnaliseDaPessoaCodigo.INDEFERIDA;
}
