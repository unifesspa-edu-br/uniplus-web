import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { FalhaDaApiComponent } from './falha-da-api.component';

const CODIGO_UNIDADE_FORA_DA_PERMISSAO =
  'uniplus.selecao.rascunho_de_processo_seletivo.unidade_fora_da_permissao';

@Component({
  selector: 'sel-recusa-do-documento-enviado',
  imports: [FalhaDaApiComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problema().code === codigoUnidadeForaDaPermissao && exibirOrientacao()) {
      <p>
        Você não configura processos na unidade informada no documento, ou o código informado não
        corresponde a uma unidade.
      </p>
    }
    <sel-falha-da-api [problema]="problema()"><ng-content /></sel-falha-da-api>
  `,
})
export class RecusaDoDocumentoEnviadoComponent {
  readonly problema = input.required<ProblemDetails>();
  readonly exibirOrientacao = input(true);
  protected readonly codigoUnidadeForaDaPermissao = CODIGO_UNIDADE_FORA_DA_PERMISSAO;
}
