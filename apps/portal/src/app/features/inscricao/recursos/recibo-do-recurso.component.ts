import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComprovanteDoRecursoDto } from '@uniplus/shared-data/selecao';
import { DadoDirective, ListaDeDadosComponent, TagComponent } from '@uniplus/shared-ui/components';

import { dataDoEnvioPorExtenso } from './situacao-do-recurso';

/** O essencial de uma versão do recurso: a inscrição, a versão, se é a que vale e quando foi enviada. */
@Component({
  selector: 'ptl-recibo-do-recurso',
  imports: [DadoDirective, ListaDeDadosComponent, TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = comprovante();
    <ui-lista-de-dados variante="destaque">
      <ng-template uiDado rotulo="Número da inscrição" [valor]="c.numeroInscricao" />
      <ng-template uiDado rotulo="Versão" [valor]="c.versao" />
      <ng-template uiDado rotulo="Situação">
        <ui-tag [variant]="c.vale ? 'success' : 'neutral'" [dot]="true">{{
          c.vale ? 'Válida' : 'Substituída'
        }}</ui-tag>
      </ng-template>
      <ng-template uiDado rotulo="Enviada em">
        <time [attr.datetime]="c.apresentadaEm">{{ enviadaEm() }}</time>
      </ng-template>
    </ui-lista-de-dados>
  `,
})
export class ReciboDoRecursoComponent {
  readonly comprovante = input.required<ComprovanteDoRecursoDto>();
  protected readonly enviadaEm = computed(() =>
    dataDoEnvioPorExtenso(this.comprovante().apresentadaEm),
  );
}
