import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { EmptyStateComponent } from '@uniplus/shared-ui/components';

import { ehImpedimentoPorInscricao } from '../../acesso/recusa-de-acesso';
import { LISTA_NAO_DISPONIVEL } from '../lista-de-convocados/lista-nao-disponivel';

/** `nao-encontrada`: sem designação na banca. `inscrito`: quem pede se inscreveu no processo. */
export type RecusaDosConvocados = 'nao-encontrada' | 'acesso-negado' | 'inscrito';

const TEXTOS: Record<RecusaDosConvocados, { readonly titulo: string; readonly texto: string }> = {
  'nao-encontrada': LISTA_NAO_DISPONIVEL,
  'acesso-negado': {
    titulo: 'Acesso negado',
    texto: 'Você não pode ver os convocados deste processo.',
  },
  inscrito: {
    titulo: 'Acesso negado',
    texto: 'Você não pode ver os convocados deste processo porque tem inscrição nele.',
  },
};

/** Só o código da API diz que a recusa é por inscrição; outro 403 não atribui motivo à pessoa. */
export function recusaDoAcessoNegado(
  ...problemas: readonly (ProblemDetails | null)[]
): 'acesso-negado' | 'inscrito' {
  const inscrito = problemas.some(
    (problema) => problema !== null && ehImpedimentoPorInscricao(problema),
  );
  return inscrito ? 'inscrito' : 'acesso-negado';
}

/** O que a tela diz quando a API recusa a lista. */
@Component({
  selector: 'sel-recusa-dos-convocados',
  standalone: true,
  imports: [EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-empty-state variant="error" [heading]="textos().titulo" [description]="textos().texto" />
  `,
})
export class RecusaDosConvocadosComponent {
  readonly recusa = input.required<RecusaDosConvocados>();

  protected readonly textos = computed(() => TEXTOS[this.recusa()]);
}
