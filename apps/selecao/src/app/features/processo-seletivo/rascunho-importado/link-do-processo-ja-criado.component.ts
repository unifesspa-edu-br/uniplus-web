import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProblemDetails } from '@uniplus/shared-core/http';

const CODIGO_JA_CADASTRADO = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_cadastrado';
const CODIGO_JA_PUBLICADO = 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado';

const CODIGOS_DE_PROCESSO_JA_CRIADO: readonly string[] = [
  CODIGO_JA_PUBLICADO,
  CODIGO_JA_CADASTRADO,
];

/** O processo importado já virou processo (publicado ou cadastrado): a recusa leva ao link. */
export function processoJaCriado(problema: ProblemDetails): boolean {
  return problema.status === 409 && CODIGOS_DE_PROCESSO_JA_CRIADO.includes(problema.code ?? '');
}

@Component({
  selector: 'sel-link-do-processo-ja-criado',
  imports: [RouterLink],
  template: `<p><a [routerLink]="['/processo-seletivo', id()]">Ver processo seletivo</a></p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkDoProcessoJaCriadoComponent {
  readonly id = input<string | null>(null);
}
