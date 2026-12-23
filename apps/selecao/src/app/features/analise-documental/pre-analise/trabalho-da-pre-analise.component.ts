import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { AnunciadorAoLeitorDeTela, RegiaoDeAvisoComponent } from '@uniplus/shared-ui/components';

import { ConferenciaComGravacaoComponent } from '../cadastro/conferencia-com-gravacao.component';
import { DadosDeclaradosComponent } from '../cadastro/dados-declarados.component';
import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { DocumentosDoCadastroComponent } from '../cadastro/documentos-do-cadastro.component';
import { GravacaoDasMarcacoes } from '../cadastro/gravacao-das-marcacoes';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { ligarAsMarcacoesALeitura } from '../cadastro/ligacao-das-marcacoes';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { ConclusaoDaPreAnaliseComponent } from './conclusao-da-pre-analise.component';
import { motivosGeraisDoPedido } from './impedimentos-da-pre-analise';
import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';
import { PedidosDoPontoComponent } from './pedidos-do-ponto.component';
import { PedirReenvioDialogComponent } from './pedir-reenvio-dialog.component';
import { faltaParaConcluir } from './regras-provisorias-da-pre-analise';
import { errosDasMarcacoes } from './textos-das-recusas';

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
    ConclusaoDaPreAnaliseComponent,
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
  private readonly gravacao = inject(GravacaoDasMarcacoes);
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
  protected readonly motivosGerais = computed(() => {
    const pre = this.leitura.cadastro()?.preAnalise;
    return pre ? motivosGeraisDoPedido(pre) : [];
  });
  protected readonly marcacaoFechada = computed(() => {
    const cadastro = this.leitura.cadastro();
    const concluida = cadastro?.situacao === SituacaoDoCadastroCodigo.CONCLUIDA;
    return concluida || !cadastro?.atribuidaAMim || this.atos.concluindo();
  });
  protected readonly erros = computed(() => ({
    ...this.errosDoQueFalta(),
    ...errosDasMarcacoes(
      this.atos.conclusao.recusa()?.problema ?? null,
      this.atos.conclusao.enviado()?.pedido,
    ),
  }));

  constructor() {
    ligarAsMarcacoesALeitura(this.gravacao, this.leitura);
  }

  protected anunciar(titulo: string): void {
    this.anunciador.dizer(`Pedido de reenvio registrado: ${titulo}.`);
  }

  private errosDoQueFalta(): Readonly<Record<string, string>> {
    if (!this.atos.tentouConcluir()) return {};
    const itens = this.leitura.cadastro()?.itensDeConferencia ?? [];
    const faltam = faltaParaConcluir(itens, this.gravacao.respostasEmTela());
    return Object.fromEntries(faltam.map((item) => [item.chave, SEM_MARCACAO]));
  }
}
