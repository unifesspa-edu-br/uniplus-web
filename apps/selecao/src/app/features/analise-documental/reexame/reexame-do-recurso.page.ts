import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SituacaoDoDocumentoNoReexameCodigo } from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  PageHeaderComponent,
  SpinnerComponent,
  ValorEmConsultaComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { AberturaDoArquivo } from '../../comum-das-bancas/abertura-do-arquivo';
import { AtualizacaoComponent } from '../../comum-das-bancas/atualizacao.component';
import { OrigemDosArquivos } from '../../comum-das-bancas/origem-dos-arquivos';
import {
  CadastroRetiradoComponent,
  type RetiradaDoCadastro,
} from '../cadastro/cadastro-retirado.component';
import { DocumentosNaoPedidosComponent } from '../cadastro/documentos-nao-pedidos.component';
import { IdentificacaoDaPessoaCandidataComponent } from '../cadastro/identificacao-da-pessoa-candidata.component';
import { localDaRota } from '../local-da-rota';
import { rotaDaAnaliseDocumental } from '../rota-da-analise-documental';
import { ArquivosDoReexame } from './arquivos-do-reexame';
import { documentosDoReexame } from './documento-do-reexame';
import { DocumentosDoReexameComponent } from './documentos-do-reexame.component';
import { LeituraDoReexame, type ReexameAAbrir } from './leitura-do-reexame';
import {
  ATUALIZAR_REEXAME,
  NAO_DECIDE_O_RECURSO,
  TEXTOS_DA_ATUALIZACAO,
  textoDaSituacaoDoConjunto,
} from './textos-do-reexame';

@Component({
  selector: 'sel-reexame-do-recurso-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    FalhaDeLeituraComponent,
    SpinnerComponent,
    ValorEmConsultaComponent,
    CadastroRetiradoComponent,
    DocumentosNaoPedidosComponent,
    IdentificacaoDaPessoaCandidataComponent,
    DocumentosDoReexameComponent,
    AtualizacaoComponent,
  ],
  providers: [
    AberturaDoArquivo,
    LeituraDoReexame,
    { provide: OrigemDosArquivos, useClass: ArquivosDoReexame },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reexame-do-recurso.page.html',
})
export class ReexameDoRecursoPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly abertura = inject(AberturaDoArquivo);
  protected readonly leitura = inject(LeituraDoReexame);
  protected readonly avisoFixo = NAO_DECIDE_O_RECURSO;
  protected readonly rotuloDaAtualizacao = ATUALIZAR_REEXAME;
  protected readonly textosDaAtualizacao = TEXTOS_DA_ATUALIZACAO;
  protected readonly pedido = computed<ReexameAAbrir>(() => ({
    local: localDaRota(this.parametros()),
    recursoId: this.parametros().get('recursoId') ?? '',
  }));
  protected readonly rotaDaLista = computed(() => rotaDaAnaliseDocumental(this.pedido().local));
  protected readonly chave = computed(() => {
    const { processoId, faseId, etapaId, bancaId } = this.pedido().local;
    return `${processoId}:${faseId}:${etapaId}:${bancaId}:${this.pedido().recursoId}`;
  });
  protected readonly documentos = computed(() => {
    const reexame = this.leitura.reexame();
    return reexame ? documentosDoReexame(reexame) : [];
  });
  protected readonly situacaoDoConjunto = computed(() => {
    const reexame = this.leitura.reexame();
    if (!reexame) return '';
    const aguardando = this.documentos()
      .filter(
        ({ situacaoDoReexame }) =>
          situacaoDoReexame.codigo === SituacaoDoDocumentoNoReexameCodigo.AGUARDANDO_VERIFICACAO,
      )
      .map(({ titulo }) => titulo);
    return textoDaSituacaoDoConjunto(reexame.situacao.codigo, aguardando);
  });
  protected readonly acompanhamento = acompanharLeitura({
    assunto: 'reexame',
    falha: this.leitura.falha,
    pendente: this.leitura.carregando,
    recarregar: () => this.leitura.tentarDeNovo(),
    registro: this.chave,
    destino: () => this.host.nativeElement.querySelector('h1'),
    recusada: computed(() => this.leitura.retirada() !== null),
  });
  protected readonly atualizar = () => this.leitura.atualizar();
  /** Na leitura nada é digitado: sair não perde nada. */
  readonly confirmarSaida = (): boolean => true;

  constructor() {
    effect(() => {
      const pedido = this.pedido();
      untracked(() => this.abrir(pedido));
    });
    this.reagirALeitura();
  }

  protected data(instante: string): string {
    return formatarDataBr(instante, 'datetime');
  }

  private abrir(pedido: ReexameAAbrir): void {
    this.abertura.descartar();
    this.leitura.abrir(pedido);
  }

  private reagirALeitura(): void {
    effect(() => {
      const retirada = this.leitura.retirada();
      if (retirada) untracked(() => this.encerrar(retirada));
    });
  }

  /** O reexame não é lido de novo nesta tela, e o arquivo que ainda chegar não se abre. */
  private encerrar(retirada: RetiradaDoCadastro): void {
    this.leitura.retirar(retirada);
    this.abertura.descartar();
  }
}
