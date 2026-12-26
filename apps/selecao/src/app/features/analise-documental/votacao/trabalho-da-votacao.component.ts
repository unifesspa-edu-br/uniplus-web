import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  RecusaNoDialogoComponent,
  ValorEmConsultaComponent,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';

import { comTextoDaPermissao } from '../../../acesso/textos-da-recusa';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { tituloDoRegistro } from '../cadastro/titulo-do-registro';
import { AtosDaVotacao } from './atos-da-votacao';
import { EncerramentoDaVotacaoComponent } from './encerramento-da-votacao.component';
import { FormularioDoParecerFinalComponent } from './formulario-do-parecer-final.component';
import {
  FormularioDoVotoComponent,
  TITULO_DA_RECUSA_DO_VOTO,
} from './formulario-do-voto.component';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { podeVotarAgora } from './preenchimento-do-voto';
import { TABELA_DA_VOTACAO } from './recusas-da-votacao';

/** O que a pessoa pode fazer agora na votação e, quando não pode, o motivo. */
@Component({
  selector: 'sel-trabalho-da-votacao',
  standalone: true,
  imports: [
    EncerramentoDaVotacaoComponent,
    FormularioDoParecerFinalComponent,
    FormularioDoVotoComponent,
    RecusaNoDialogoComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trabalho-da-votacao.component.html',
})
export class TrabalhoDaVotacaoComponent {
  private readonly leitura = inject(LeituraDaVotacao);
  protected readonly leituraDoCadastro = inject(LeituraDoCadastro);
  protected readonly atos = inject(AtosDaVotacao);
  protected readonly idDaSecao = 'sel-trabalho-da-votacao';
  protected readonly tituloDaRecusa = computed(() =>
    tituloDoRegistro(this.atos.voto.semDesfecho(), TITULO_DA_RECUSA_DO_VOTO),
  );
  protected readonly votacao = this.leitura.votacao;
  protected readonly aberta = computed(
    () => this.votacao()?.situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA,
  );
  /** Enquanto o envio não se resolve, o formulário fica para ser repetido. */
  protected readonly ofereceVoto = computed(
    () =>
      podeVotarAgora(this.votacao()) ||
      this.atos.voto.enviando() ||
      this.atos.voto.semConfirmacao() !== null,
  );
  protected readonly recusa = computed(() =>
    recusaVista(comTextoDaPermissao(this.atos.voto.recusa()), {}, TABELA_DA_VOTACAO),
  );
  protected readonly visivel = computed(
    () => this.aberta() || this.ofereceVoto() || this.atos.voto.recusa() !== null,
  );
}
