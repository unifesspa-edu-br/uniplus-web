import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComprovanteDaManifestacaoDto } from '@uniplus/shared-data/selecao';
import { DadoDirective, ListaDeDadosComponent } from '@uniplus/shared-ui/components';
import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

import { nomeDaChamada } from '../nome-da-chamada';
import { CURSO_NAO_INFORMADO } from './textos-da-manifestacao';

@Component({
  selector: 'ptl-comprovante-da-manifestacao',
  standalone: true,
  imports: [DadoDirective, ListaDeDadosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 class="card__title">Comprovante da manifestação</h3>
    <ui-lista-de-dados [colunas]="2">
      <ng-template uiDado rotulo="Número de inscrição" [valor]="comprovante().numeroInscricao" />
      <ng-template uiDado rotulo="Processo seletivo" [valor]="comprovante().nomeDoProcesso" />
      <ng-template uiDado rotulo="Chamada" [valor]="chamada()" />
      <ng-template uiDado rotulo="Curso" [valor]="curso()" />
      <ng-template uiDado rotulo="Registrada em" [valor]="registradaEm()" />
    </ui-lista-de-dados>
  `,
})
export class ComprovanteDaManifestacaoComponent {
  readonly comprovante = input.required<ComprovanteDaManifestacaoDto>();

  protected readonly curso = computed(() => this.comprovante().curso?.nome ?? CURSO_NAO_INFORMADO);
  protected readonly chamada = computed(() => nomeDaChamada(this.comprovante().numeroDaChamada));
  protected readonly registradaEm = computed(() =>
    instanteLegivelComSegundos(this.comprovante().confirmadaEm),
  );
}
