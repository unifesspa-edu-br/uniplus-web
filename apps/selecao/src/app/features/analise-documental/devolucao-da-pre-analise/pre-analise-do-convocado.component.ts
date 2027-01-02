import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  SituacaoDaPreAnaliseCodigo,
  type PreAnaliseDoConvocadoDto,
} from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { momentoEmBelem } from '../cadastro/momento';
import { nomeDoFormulario, prazoDeEnvio } from './formularios-da-devolucao';

const SEM_MOTIVO = 'Não é possível devolver esta pré-análise agora.';

let sequencia = 0;

/** Por que a pré-análise não pode ser devolvida, nas palavras da API; vazio quando pode. */
export function motivosParaNaoDevolver({
  podeDevolver,
  impedimentosDaDevolucao,
}: PreAnaliseDoConvocadoDto): readonly string[] {
  if (podeDevolver) return [];
  const daApi = impedimentosDaDevolucao.map(({ mensagem }) => mensagem);
  return daApi.length > 0 ? daApi : [SEM_MOTIVO];
}

/** Uma pré-análise da pessoa candidata: a situação, os prazos e o que impede devolvê-la. */
@Component({
  selector: 'sel-pre-analise-do-convocado',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="form-grid form-grid--1col" [attr.aria-labelledby]="idDoTitulo">
      <h3 class="wrap-anywhere" [id]="idDoTitulo">{{ preAnalise().bancaNome }}</h3>
      <ui-valor-em-consulta rotulo="Situação" [valor]="situacao()" />
      @if (preAnalise().concluidaEm; as conclusao) {
        <ui-valor-em-consulta rotulo="Concluída em" [valor]="momento(conclusao)" />
      }
      @for (prazo of prazos(); track prazo.codigo) {
        <ui-valor-em-consulta [rotulo]="prazo.rotulo" [valor]="prazo.valor" />
      }
      @if (motivos().length > 0) {
        <div>
          <p [id]="idDosMotivos">Esta pré-análise não pode ser devolvida:</p>
          <ul class="u-list wrap-anywhere" [attr.aria-labelledby]="idDosMotivos">
            @for (motivo of motivos(); track $index) {
              <li>{{ motivo }}</li>
            }
          </ul>
        </div>
      }
    </article>
  `,
})
export class PreAnaliseDoConvocadoComponent {
  readonly preAnalise = input.required<PreAnaliseDoConvocadoDto>();

  protected readonly idDoTitulo = `sel-pre-analise-do-convocado-${++sequencia}`;
  protected readonly idDosMotivos = `${this.idDoTitulo}-motivos`;
  protected readonly momento = momentoEmBelem;
  protected readonly situacao = computed(() =>
    this.preAnalise().situacao === SituacaoDaPreAnaliseCodigo.CONCLUIDA
      ? 'Concluída'
      : 'Não concluída',
  );
  protected readonly prazos = computed(() =>
    this.preAnalise().formularios.map((formulario, posicao) => ({
      codigo: formulario.formularioCodigo,
      rotulo: `Prazo de envio (${nomeDoFormulario(formulario, posicao)})`,
      valor: prazoDeEnvio(formulario),
    })),
  );
  protected readonly motivos = computed(() => motivosParaNaoDevolver(this.preAnalise()));
}
