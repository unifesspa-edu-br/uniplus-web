import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import {
  EscritosPorCopiarComponent,
  type EscritoPorCopiar,
} from '../../comum-das-bancas/escritos-por-copiar.component';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { AtosDaVotacao } from './atos-da-votacao';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { PreenchimentoDoParecerFinal, podeRegistrarAgora } from './preenchimento-do-parecer-final';
import { PreenchimentoDoVoto, podeVotarAgora } from './preenchimento-do-voto';

/** O que foi escrito e já não tem formulário para ser enviado, para a pessoa copiar. */
@Component({
  selector: 'sel-escritos-nao-enviados',
  standalone: true,
  imports: [EscritosPorCopiarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sel-escritos-por-copiar [escritos]="escritos()" [semDesfecho]="atos.semDesfecho()" />
  `,
})
export class EscritosNaoEnviadosComponent {
  private readonly cadastro = inject(LeituraDoCadastro);
  protected readonly atos = inject(AtosDaVotacao);
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly voto = inject(PreenchimentoDoVoto);
  private readonly parecer = inject(PreenchimentoDoParecerFinal);
  protected readonly escritos = computed<readonly EscritoPorCopiar[]>(() => {
    const retirado = this.cadastro.retirada() !== null;
    const votacao = this.leitura.votacao();
    const observacao = this.voto.observacaoNaoEnviada();
    const justificativa = this.parecer.escrito();
    return [
      ...(observacao && (retirado || !podeVotarAgora(votacao))
        ? [{ titulo: 'Observação do seu voto', linhas: [observacao] }]
        : []),
      ...(justificativa.length > 0 && (retirado || !podeRegistrarAgora(votacao))
        ? [{ titulo: 'Parecer final', linhas: justificativa }]
        : []),
    ];
  });
}
