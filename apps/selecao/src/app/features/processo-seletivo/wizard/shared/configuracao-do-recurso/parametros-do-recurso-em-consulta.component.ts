import {
  LEGENDA_DO_PRAZO_DE_INTERPOSICAO,
  LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA,
  NOME_DO_CONTROLE_DO_RECURSO,
} from '../recusas/nome-do-controle-do-recurso';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { parametrosEmTexto } from './leitura-dos-parametros';
import type { LeituraDoRecurso, ParametrosDoRecurso } from './parametros-do-recurso';

/**
 * Os parâmetros do recurso de um processo que não admite edição: cada valor com o nome que a
 * leitura devolveu, ou o código quando ela não trouxe nome. Não lê opção nenhuma da API: o
 * processo publicado mostra o que foi gravado.
 */
@Component({
  selector: 'sel-parametros-do-recurso-em-consulta',
  imports: [ValorEmConsultaComponent],
  template: `
    @let lido = texto();
    <div class="form-grid">
      <ui-valor-em-consulta [rotulo]="legendaDoPrazo" [valor]="lido.prazo" />
      <ui-valor-em-consulta
        rotulo="Admite instância superior"
        [valor]="lido.admiteInstanciaSuperior"
      />
      <ui-valor-em-consulta [rotulo]="nome.efeitoSuspensivo" [valor]="lido.efeitoSuspensivo" />
      <ui-valor-em-consulta [rotulo]="nome.quemPodeRecorrer" [valor]="lido.quemPodeRecorrer" />
      <ui-valor-em-consulta
        [rotulo]="nome.formularioCodigo"
        [valor]="parametros().formularioCodigo"
      />
      <ui-valor-em-consulta [rotulo]="nome.guardaDaVaga" [valor]="lido.guardaDaVaga" />
      @if (lido.prazoDaSegundaInstancia !== null) {
        <ui-valor-em-consulta
          [rotulo]="legendaDoPrazoDaSegundaInstancia"
          [valor]="lido.prazoDaSegundaInstancia"
        />
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class ParametrosDoRecursoEmConsultaComponent {
  protected readonly nome = NOME_DO_CONTROLE_DO_RECURSO;
  protected readonly legendaDoPrazo = LEGENDA_DO_PRAZO_DE_INTERPOSICAO;
  protected readonly legendaDoPrazoDaSegundaInstancia = LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA;
  readonly parametros = input.required<ParametrosDoRecurso>();
  readonly leitura = input.required<LeituraDoRecurso>();

  protected readonly texto = computed(() => parametrosEmTexto(this.parametros(), this.leitura()));
}
