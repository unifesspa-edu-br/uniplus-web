import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { ObservacoesDosVotosDto } from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { LeituraDaVotacao } from './leitura-da-votacao';

function porSentido({ favoraveis, desfavoraveis }: ObservacoesDosVotosDto) {
  return [
    { titulo: 'Em votos favoráveis', observacoes: favoraveis },
    { titulo: 'Em votos desfavoráveis', observacoes: desfavoraveis },
  ];
}

/**
 * O sentido apurado, o placar e, para quem conduz, as observações: só o que a API envia, sem
 * deduzir o sentido pelo placar e sem dizer de quem é cada voto.
 */
@Component({
  selector: 'sel-resultado-da-votacao',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-da-votacao.component.html',
})
export class ResultadoDaVotacaoComponent {
  protected readonly leitura = inject(LeituraDaVotacao);
  protected readonly observacoes = computed(() => {
    const observacoes = this.leitura.votacao()?.observacoes;
    return observacoes ? porSentido(observacoes) : [];
  });
}
