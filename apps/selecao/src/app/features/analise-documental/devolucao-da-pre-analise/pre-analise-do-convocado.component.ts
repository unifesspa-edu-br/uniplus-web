import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  SituacaoDaPreAnaliseCodigo,
  type PreAnaliseDoConvocadoDto,
} from '@uniplus/shared-data/selecao';
import {
  IndisponivelPeloMotivoDirective,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';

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

/** Uma pré-análise da pessoa candidata: a situação, os prazos e a devolução, ou o que a impede. */
@Component({
  selector: 'sel-pre-analise-do-convocado',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, ValorEmConsultaComponent],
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
      @if (semConfirmacao()) {
        <p>A devolução ficou sem confirmação.</p>
      } @else if (motivos().length > 0) {
        <div>
          <p [id]="idDosMotivos">Esta pré-análise não pode ser devolvida:</p>
          <ul class="u-list wrap-anywhere" [attr.aria-labelledby]="idDosMotivos">
            @for (motivo of motivos(); track $index) {
              <li>{{ motivo }}</li>
            }
          </ul>
        </div>
      }
      @if (semConfirmacao() || preAnalise().podeDevolver) {
        <div>
          <button
            #botao
            type="button"
            class="btn btn--secondary"
            [attr.aria-label]="rotuloDoBotao() + ': ' + preAnalise().bancaNome"
            [uiIndisponivelPeloMotivo]="impedimentoDaTela() ? idDoImpedimento : null"
            (click)="devolver.emit(botao)"
          >
            {{ rotuloDoBotao() }}
          </button>
          @if (impedimentoDaTela(); as impedimento) {
            <p [id]="idDoImpedimento">{{ impedimento }}</p>
          }
        </div>
      }
    </article>
  `,
})
export class PreAnaliseDoConvocadoComponent {
  readonly preAnalise = input.required<PreAnaliseDoConvocadoDto>();
  /** A devolução desta pré-análise ficou sem confirmação, e pode ser repetida. */
  readonly semConfirmacao = input.required<boolean>();
  /** Por que a tela não deixa devolver agora, ainda que a API permita; nulo quando deixa. */
  readonly impedimentoDaTela = input.required<string | null>();
  /** Leva o botão acionado, para o foco saber se ele continua na tela. */
  readonly devolver = output<HTMLButtonElement>();

  protected readonly idDoTitulo = `sel-pre-analise-do-convocado-${++sequencia}`;
  protected readonly idDosMotivos = `${this.idDoTitulo}-motivos`;
  protected readonly idDoImpedimento = `${this.idDoTitulo}-impedimento`;
  protected readonly rotuloDoBotao = computed(() =>
    this.semConfirmacao() ? 'Repetir devolução' : 'Devolver pré-análise',
  );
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
