import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AnunciadorAoLeitorDeTela, RegiaoDeAvisoComponent } from '@uniplus/shared-ui/components';

import { ConferenciaComGravacaoComponent } from '../cadastro/conferencia-com-gravacao.component';
import { DadosDeclaradosComponent } from '../cadastro/dados-declarados.component';
import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { DocumentosDoCadastroComponent } from '../cadastro/documentos-do-cadastro.component';
import { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { GravarOQueFaltaComponent } from '../cadastro/gravar-o-que-falta.component';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { ligarORascunhoALeitura } from '../cadastro/ligacao-do-rascunho';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { ConclusaoDaPreAnaliseComponent } from './conclusao-da-pre-analise.component';
import {
  acompanharEdicao,
  acompanharMotivoParaNaoPedir,
  acompanharPreparo,
} from './edicao-da-pre-analise';
import { ParecerPreliminarComponent } from './parecer-preliminar.component';
import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';
import { PedidosDoPontoComponent } from './pedidos-do-ponto.component';
import { PedirReenvioDialogComponent } from './pedir-reenvio-dialog.component';
import { faltaParaConcluir } from './regras-provisorias-da-pre-analise';

const SEM_MARCACAO = 'Marque este item antes de concluir.';

/** O que a banca de pré-análise faz no cadastro aberto. */
@Component({
  selector: 'sel-trabalho-da-pre-analise',
  standalone: true,
  imports: [
    RegiaoDeAvisoComponent,
    ConferenciaComGravacaoComponent,
    DadosDeclaradosComponent,
    DocumentosDoCadastroComponent,
    GravarOQueFaltaComponent,
    ConclusaoDaPreAnaliseComponent,
    ParecerPreliminarComponent,
    PedidosDoPontoComponent,
    PedirReenvioDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trabalho-da-pre-analise.component.html',
  host: { class: 'form-grid form-grid--1col' },
})
export class TrabalhoDaPreAnaliseComponent {
  protected readonly leitura = inject(LeituraDoCadastro);
  protected readonly preparo = inject(PedidoDeReenvioEmPreparo);
  private readonly gravacao = inject(GravacaoDoRascunho);
  private readonly atos = inject(AtosDaPreAnalise);
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly emTela = computed(() => {
    const emTela = this.leitura.emTela();
    return emTela ? { local: emTela.local, avaliacaoId: emTela.avaliacaoId } : null;
  });
  protected readonly documentos = computed(() => {
    const cadastro = this.leitura.cadastro();
    return cadastro ? documentosDoCadastro(cadastro) : [];
  });
  protected readonly emPreparo = acompanharPreparo();
  protected readonly editavel = acompanharEdicao();
  private readonly motivoParaNaoPedir = acompanharMotivoParaNaoPedir();
  protected readonly motivoGeral = computed(() =>
    this.editavel() ? this.motivoParaNaoPedir() : null,
  );
  protected readonly erros = computed(() => ({
    ...this.errosDoQueFalta(),
    ...this.atos.erros().marcacoes,
  }));

  constructor() {
    ligarORascunhoALeitura(this.gravacao, this.leitura);
  }

  protected anunciar(titulo: string): void {
    this.anunciador.dizer(`Pedido de reenvio gravado: ${titulo}.`);
  }

  private errosDoQueFalta(): Readonly<Record<string, string>> {
    if (!this.atos.tentouConcluir()) return {};
    const itens = this.leitura.cadastro()?.itensDeConferencia ?? [];
    const faltam = faltaParaConcluir(itens, this.gravacao.marcacoes.emTela());
    return Object.fromEntries(faltam.map((item) => [item.chave, SEM_MARCACAO]));
  }
}
