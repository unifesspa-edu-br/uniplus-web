import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { paradaDaEdicaoDoPasso } from '../../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import type { AbaDoFormulario } from '../abas-do-formulario';
import { AplicacaoDeModelo } from '../servicos/aplicacao-de-modelo.service';

const MODELO_AUSENTE = 'Escolha o modelo antes de aplicá-lo.';

/**
 * Partir de um modelo da Configuração: a escolha do modelo da aba e o pedido de aplicação, com a
 * origem, a recusa e o resumo da última aplicação. Aplicar substitui o formulário inteiro.
 */
@Component({
  selector: 'sel-modelo-do-formulario',
  imports: [FalhaDeLeituraComponent, IndicadorDaLeituraDirective],
  templateUrl: './modelo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class ModeloDoFormularioComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly parada = paradaDaEdicaoDoPasso();
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly modeloAusente = MODELO_AUSENTE;
  protected readonly aplicacao = inject(AplicacaoDeModelo);
  protected readonly leitura = this.aplicacao.leituraDosModelos;

  readonly aba = input.required<AbaDoFormulario>();
  /** A recusa do pedido de aplicação, para o leitor de tela ouvir. */
  readonly anunciou = output<string>();

  protected readonly semProcesso = computed(() => this.store.processoSeletivoId() === null);
  protected readonly semModelo = computed(() => this.aba().modeloEscolhido === '');

  protected readonly indisponivel = computed(
    () => this.parada.parada() || this.semModelo() || this.semProcesso(),
  );

  protected pedir(): void {
    if (this.indisponivel()) return;
    const aba = this.aba();
    const recusa = this.aplicacao.pedir(aba.formulario, aba.ehInscricao);
    if (recusa !== null) this.anunciou.emit(recusa);
  }
}
