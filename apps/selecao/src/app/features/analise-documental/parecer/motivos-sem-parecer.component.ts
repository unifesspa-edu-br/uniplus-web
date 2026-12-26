import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { AlertComponent } from '@uniplus/shared-ui/components';

import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { seDecide } from './documento-do-parecer';
import { SEM_PERMISSAO_PARA_O_PARECER, motivosDaApi } from './impedimentos-do-registro';

const DECIDE_POR_VOTACAO =
  'Esta banca decide por votação. O voto e o parecer ficam na página da votação deste cadastro.';

/**
 * Por que o cadastro aberto não tem o formulário do parecer. A banca que decide por votação não
 * recebe da API os motivos do parecer.
 */
export function motivosSemParecer(cadastro: CadastroAbertoDto): readonly string[] {
  if (!cadastro.impedimentosDoParecer) return [DECIDE_POR_VOTACAO];
  const documentos = documentosDoCadastro(cadastro).filter(seDecide);
  const motivos = motivosDaApi(cadastro, documentos);
  return motivos.length > 0 ? motivos : [SEM_PERMISSAO_PARA_O_PARECER];
}

@Component({
  selector: 'sel-motivos-sem-parecer',
  standalone: true,
  imports: [AlertComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-alert variant="info" [dynamic]="false">
      @for (motivo of motivos(); track $index) {
        <p>{{ motivo }}</p>
      }
      @if (rotaDaVotacao(); as rota) {
        <a [routerLink]="rota">Ir para a votação deste cadastro</a>
      }
    </ui-alert>
  `,
})
export class MotivosSemParecerComponent {
  readonly motivos = input.required<readonly string[]>();
  /** A página do cadastro na votação; nulo na banca em que uma só pessoa decide. */
  readonly rotaDaVotacao = input<readonly string[] | null>(null);
}
