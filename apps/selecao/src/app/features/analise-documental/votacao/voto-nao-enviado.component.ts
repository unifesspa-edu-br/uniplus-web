import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import {
  EscritosPorCopiarComponent,
  type EscritoPorCopiar,
} from '../cadastro/escritos-por-copiar.component';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { PreenchimentoDoVoto, podeVotarAgora } from './preenchimento-do-voto';

/** A observação escrita que já não tem formulário para ser enviada, para a pessoa copiar. */
@Component({
  selector: 'sel-voto-nao-enviado',
  standalone: true,
  imports: [EscritosPorCopiarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sel-escritos-por-copiar [escritos]="escritos()" />`,
})
export class VotoNaoEnviadoComponent {
  private readonly cadastro = inject(LeituraDoCadastro);
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly preenchimento = inject(PreenchimentoDoVoto);
  protected readonly escritos = computed<readonly EscritoPorCopiar[]>(() => {
    const observacao = this.preenchimento.observacaoNaoEnviada();
    const semFormulario =
      this.cadastro.retirada() !== null || !podeVotarAgora(this.leitura.votacao());
    if (!observacao || !semFormulario) return [];
    return [{ titulo: 'Observação do seu voto', linhas: [observacao] }];
  });
}
