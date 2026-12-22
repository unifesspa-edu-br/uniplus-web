import { nomeDoIrAoCampo } from '../../../shared/recusas/nome-do-ir-ao-campo';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';

import type { WizardDraft } from '../../../modelos/rascunho.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { lugarDaRecusaDaPublicacao } from '../../../shared/recusas/lugar-da-recusa-da-publicacao';
import {
  RecusasDaPublicacao,
  SEM_CAMPO,
  type RecusaDaPublicacao,
} from '../../../shared/recusas/recusas-da-publicacao.service';
import { eRecusaDaProvaPresencial } from '../../prova-presencial/recusas-da-publicacao-na-prova-presencial.service';
import { campoDasVagasNaRecusa, irAoCampoDasVagas } from '../../vagas/ida-ao-campo-das-vagas';
import { passoDaRecusaDasEdicoes, passoPeloRotulo } from '../destino-das-pendencias';
import { ondeCorrigirARecusaDoPedido } from '../onde-corrigir-a-recusa';

function temCampoNaTela(
  recusa: RecusaDaPublicacao,
  cronograma: WizardDraft['cronograma'],
): boolean {
  const lugar = lugarDaRecusaDaPublicacao(recusa, cronograma);
  return (
    passoDaRecusaDasEdicoes(recusa.codigo, recusa.campo) !== null ||
    eRecusaDaProvaPresencial(recusa) ||
    campoDasVagasNaRecusa(recusa.campo) !== null ||
    (lugar !== null && lugar.tipo !== 'passo')
  );
}

/**
 * As causas (`errors[]`) da última publicação recusada, na ordem em que a API as deu, cada uma com
 * a mensagem, o código e a página que a explica. Elas só aparecem enquanto a resposta que as trouxe
 * é a última: uma publicação aceita, a troca de processo ou a saída do rascunho as retiram. O
 * checklist da tela resume a mesma conferência por assunto, sem chave que o ligue a estas causas.
 *
 * A causa que aponta uma fase ou uma etapa que existe no cronograma tem "Ir ao campo", que abre o
 * passo Cronograma no controle dela; a achada pelos identificadores, nunca pela posição.
 */
@Component({
  selector: 'sel-recusas-da-publicacao',
  imports: [RecusaDoCampoComponent],
  templateUrl: './recusas-da-publicacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'step-section',
    role: 'region',
    'aria-labelledby': 'revisao-recusas-titulo',
  },
})
export class RecusasDaPublicacaoComponent {
  readonly comAtalhoParaOPasso = input(true);
  private readonly store = inject(ProcessoSeletivoStore);
  protected readonly recusasDoServidor = inject(RecusasDaPublicacao);

  protected readonly semCampo = SEM_CAMPO;
  protected readonly nomeDoBotao = nomeDoIrAoCampo;

  /** Cada causa, com a indicação de que há campo para onde levar a pessoa. */
  protected readonly itens = computed(() => {
    const cronograma = this.store.draft().cronograma;
    return this.recusasDoServidor.recusas().map((recusa) => {
      return {
        recusa,
        passoDasEdicoes: passoDaRecusaDasEdicoes(recusa.codigo, recusa.campo),
        ondeCorrigir: ondeCorrigirARecusaDoPedido(recusa.campo),
        comCampo: temCampoNaTela(recusa, cronograma),
      };
    });
  });

  protected irAoCampo(recusa: RecusaDaPublicacao): void {
    const campoDasVagas = campoDasVagasNaRecusa(recusa.campo);
    if (campoDasVagas !== null) return irAoCampoDasVagas(this.store, campoDasVagas);
    const passoDasEdicoes = passoDaRecusaDasEdicoes(recusa.codigo, recusa.campo);
    if (passoDasEdicoes === null) this.recusasDoServidor.destino.set(recusa);
    const passo =
      passoDasEdicoes ?? (eRecusaDaProvaPresencial(recusa) ? 'Prova presencial' : 'Cronograma');
    this.store.goTo(passoPeloRotulo(passo).indice);
  }
}
