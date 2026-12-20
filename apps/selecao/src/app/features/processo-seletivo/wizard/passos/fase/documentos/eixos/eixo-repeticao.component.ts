import { FormularioDoCronograma } from '../../../cronograma/servicos/formulario-do-cronograma.service';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { ProcessoSeletivoStore } from '../../../../processo-seletivo.store';
import { ExigenciasDaFaseStore } from '../exigencias-da-fase.store';
import { GatilhoDasExigenciasStore } from '../gatilho-das-exigencias.store';
import { FaseEmEdicao } from '../../fase-em-edicao';

@Component({
  selector: 'sel-eixo-repeticao',
  templateUrl: './eixo-repeticao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class EixoRepeticaoComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly exigencias = inject(ExigenciasDaFaseStore);
  private readonly faseEmEdicao = inject(FaseEmEdicao);

  readonly documentoId = input.required<string>();

  protected readonly idDaFase = this.faseEmEdicao.idDaFase;
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly gatilho = inject(GatilhoDasExigenciasStore);
}
