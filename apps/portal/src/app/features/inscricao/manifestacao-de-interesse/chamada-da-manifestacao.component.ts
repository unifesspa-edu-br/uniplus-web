import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ChamadaDaManifestacaoDoCandidatoDto } from '@uniplus/shared-data/selecao';
import { TagComponent } from '@uniplus/shared-ui/components';
import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

import { ComprovanteDaManifestacaoComponent } from './comprovante-da-manifestacao.component';
import { nomeDaChamada } from '../nome-da-chamada';
import { CURSO_NAO_INFORMADO, apresentacaoDa } from './textos-da-manifestacao';

/** Uma chamada com prazo: a situação por escrito, o prazo e o que a pessoa pode fazer nela. */
@Component({
  selector: 'ptl-chamada-da-manifestacao',
  standalone: true,
  imports: [ComprovanteDaManifestacaoComponent, RouterLink, TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chamada-da-manifestacao.component.html',
  styleUrl: './chamada-da-manifestacao.component.css',
})
export class ChamadaDaManifestacaoComponent {
  readonly chamada = input.required<ChamadaDaManifestacaoDoCandidatoDto>();
  /** O curso da inscrição; `null` quando a API não o informa. */
  readonly curso = input<string | null>(null);
  /** A situação está sendo relida, e a ação espera o resultado. */
  readonly atualizando = input(false);
  readonly manifestar = output<ChamadaDaManifestacaoDoCandidatoDto>();

  protected readonly textos = { cursoNaoInformado: CURSO_NAO_INFORMADO };
  protected readonly nome = computed(() => nomeDaChamada(this.chamada().numeroDaChamada));
  protected readonly apresentacao = computed(() => apresentacaoDa(this.chamada().situacao));
  protected readonly inicio = computed(() => instanteLegivelComSegundos(this.chamada().inicio));
  protected readonly fim = computed(() => instanteLegivelComSegundos(this.chamada().fim));
}
