import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  SituacaoDoCadastroCodigo,
  type FormularioDaPreAnaliseDto,
} from '@uniplus/shared-data/selecao';
import { AlertComponent, ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { momentoEmBelem } from '../cadastro/momento';
import { CADASTRO_DISPONIVEL } from '../linha-do-cadastro';

const ROTULOS_DA_SITUACAO: Readonly<Record<string, string>> = {
  [SituacaoDoCadastroCodigo.DISPONIVEL]: CADASTRO_DISPONIVEL,
  [SituacaoDoCadastroCodigo.CONCLUIDA]: 'Pré-análise concluída',
};

function rotuloDoPrazo(
  { titulo, prazoEncerrado }: FormularioDaPreAnaliseDto,
  posicao: number,
  total: number,
): string {
  const frase = prazoEncerrado
    ? 'Envio e reenvio encerrados em'
    : 'A pessoa candidata pode enviar e reenviar até';
  const nome = titulo ?? (total > 1 ? `formulário ${posicao + 1}` : null);
  return nome ? `${frase} (${nome})` : frase;
}

/** Em que pé está a pré-análise e até quando a pessoa candidata pode reenviar. */
@Component({
  selector: 'sel-situacao-da-pre-analise',
  standalone: true,
  imports: [AlertComponent, ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (preAnalise(); as pre) {
      <ui-valor-em-consulta rotulo="Situação" [valor]="situacao()" />
      @for (prazo of prazos(); track prazo.formularioCodigo) {
        <ui-valor-em-consulta [rotulo]="prazo.rotulo" [valor]="prazo.valor" />
      }
      @if (pre.concluidaEm; as conclusao) {
        <ui-valor-em-consulta rotulo="Concluída em" [valor]="momento(conclusao)" />
      } @else {
        <p>
          A pessoa candidata só recebe os pedidos de reenvio e o parecer preliminar quando a
          pré-análise é concluída.
        </p>
      }
      @if (pre.temReenvioParaRever) {
        <ui-alert variant="warning" heading="Há reenvio para rever">
          A pessoa candidata enviou algo novo depois da conclusão.
        </ui-alert>
      }
    } @else {
      <p>Os dados da pré-análise deste cadastro ainda não estão disponíveis.</p>
    }
  `,
  host: { class: 'form-grid form-grid--1col' },
})
export class SituacaoDaPreAnaliseComponent {
  private readonly leitura = inject(LeituraDoCadastro);
  protected readonly momento = momentoEmBelem;
  protected readonly preAnalise = computed(() => this.leitura.cadastro()?.preAnalise);
  protected readonly prazos = computed(() =>
    (this.preAnalise()?.formularios ?? []).map((formulario, posicao, todos) => ({
      formularioCodigo: formulario.formularioCodigo,
      rotulo: rotuloDoPrazo(formulario, posicao, todos.length),
      valor: formulario.fimDoPrazo ? momentoEmBelem(formulario.fimDoPrazo) : '',
    })),
  );
  protected readonly situacao = computed(
    () => ROTULOS_DA_SITUACAO[this.leitura.cadastro()?.situacao ?? ''] ?? 'Em pré-análise',
  );
}
