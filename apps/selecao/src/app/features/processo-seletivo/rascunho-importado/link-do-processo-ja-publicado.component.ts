import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export const CODIGO_JA_CADASTRADO = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_cadastrado';
export const CODIGO_JA_PUBLICADO = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado';

@Component({
  selector: 'sel-link-do-processo-ja-publicado',
  imports: [RouterLink],
  template: `<a [routerLink]="['/processo-seletivo', id()]">Ver processo seletivo</a>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkDoProcessoJaPublicadoComponent {
  readonly id = input<string | null>(null);
}
