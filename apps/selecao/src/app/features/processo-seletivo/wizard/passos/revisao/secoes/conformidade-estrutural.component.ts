import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import { ReferenciaAoSuporteComponent } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { rotuloDoPassoNaTela } from '../../../shared/referencia-da-tela';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { orientacaoDependeDoPasso } from '../destino-das-pendencias';
import { rotuloDaDimensao } from '../grupos-da-revisao';
import { ProntidaoDaPublicacao } from '../prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../servicos/conferencia-da-publicacao.service';
import { irAoCampoDasVagas, type CampoDasVagas } from '../../vagas/ida-ao-campo-das-vagas';

/** O checklist estrutural da publicação, agrupado por dimensão, com o atalho para o passo que resolve cada pendência. */
@Component({
  selector: 'sel-conformidade-estrutural',
  imports: [ReferenciaAoSuporteComponent],
  templateUrl: './conformidade-estrutural.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'step-section',
    role: 'region',
    'aria-labelledby': 'revisao-estrutural-titulo',
  },
})
export class ConformidadeEstruturalComponent {
  readonly comAtalhoParaOPasso = input(true);
  readonly pontoDisponivel = input(true);
  readonly pontoSelecionado = output<string>();
  protected ponto(codigo: string): string | null {
    const indice = codigo.indexOf(':/');
    return indice < 0 ? null : codigo.slice(indice + 1);
  }
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly prontidao = inject(ProntidaoDaPublicacao);
  protected readonly conferencia = inject(ConferenciaDaPublicacao);
  protected readonly idDoAviso = 'aviso-de-atualizacao-do-checklist';

  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly rotuloDaDimensao = rotuloDaDimensao;
  protected readonly orientacaoDependeDoPasso = orientacaoDependeDoPasso;
  protected readonly passoDaRevisao = rotuloDoPassoNaTela('Revisão e publicação');

  protected resolver(passo: number, campoDasVagas?: CampoDasVagas): void {
    if (campoDasVagas) return irAoCampoDasVagas(this.store, campoDasVagas);
    this.store.goTo(passo);
  }

  /** Dois cliques seguidos pedem a mesma leitura: o segundo espera a primeira. */
  protected atualizar(): void {
    if (this.prontidao.carregando()) return;
    void this.conferencia.atualizar();
  }
}
