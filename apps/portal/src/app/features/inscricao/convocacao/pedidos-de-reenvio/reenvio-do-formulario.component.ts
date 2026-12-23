import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { SituacaoDoItemDoPedidoCodigo as Codigo } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { VerificacaoComAAbaVisivel } from '../../formulario/verificacao-com-a-aba-visivel';
import { AtualizacaoDoFormulario } from '../atualizacao-do-formulario';
import { DiaDaConvocacao } from '../dia-da-convocacao';
import { EnvioDaConvocacao, O_QUE_SE_ENVIA } from '../envio-da-convocacao';
import { LeituraDaConvocacao } from '../leitura-da-convocacao';
import type { DadosDoReenvio } from './dados-do-reenvio';
import {
  documentoDoItem,
  documentosDoReenvio,
  itensComArquivoSemReenvio,
} from './documentos-do-reenvio';
import { esperaDoReenvio } from './espera-do-reenvio';
import type { FormularioDoReenvio } from './formulario-do-reenvio';
import { GravacaoDoReenvio, type ResultadoDoReenvio } from './gravacao-do-reenvio';
import { LeituraDosPedidos } from './leitura-dos-pedidos';
import { PedidoDeReenvioComponent } from './pedido-de-reenvio.component';
import { type FormularioComPedidos, aindaSeReenvia } from './pedidos-por-formulario';
import { RespostasDoReenvio } from './respostas-do-reenvio';

/**
 * Os pedidos de um formulário e o reenvio dos itens deles. Os pedidos dividem a versão do formulário: há
 * uma só leitura, um só envio de arquivos e um só reenvio por vez. Sem item a reenviar, o formulário nem
 * é lido.
 */
@Component({
  selector: 'ptl-reenvio-do-formulario',
  standalone: true,
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    PedidoDeReenvioComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    LeituraDaConvocacao,
    EnvioDaConvocacao,
    DiaDaConvocacao,
    RespostasDoReenvio,
    GravacaoDoReenvio,
    { provide: O_QUE_SE_ENVIA, useValue: 'este item' },
  ],
  templateUrl: './reenvio-do-formulario.component.html',
  styleUrl: './reenvio-do-formulario.component.css',
})
export class ReenvioDoFormularioComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly pedidos = inject(LeituraDosPedidos);
  private readonly envio = inject(EnvioDaConvocacao).envio;
  private readonly respostas = inject(RespostasDoReenvio);
  protected readonly leitura = inject(LeituraDaConvocacao);
  protected readonly gravacao = inject(GravacaoDoReenvio);
  private readonly atualizacao = new AtualizacaoDoFormulario(this.gravacao.concluidos, (relido) =>
    this.leitura.adotarSalvo(relido),
  );
  private readonly verificacao = new VerificacaoComAAbaVisivel(() => this.consultarVerificacao());

  readonly formulario = input.required<FormularioComPedidos>();

  private readonly itens = computed(() => this.formulario().pedidos.flatMap((p) => p.itens));
  protected readonly haOQueReenviar = computed(() => this.itens().some(aindaSeReenvia));
  private readonly lidos = computed(() => this.leitura.carregada()?.documentos ?? null);
  private readonly documentos = computed(() => {
    const lidos = this.lidos();
    return lidos ? documentosDoReenvio(lidos) : null;
  });
  private readonly dados = computed<DadosDoReenvio>(() => {
    const { pedidos } = this.formulario();
    return new Map(pedidos.flatMap(({ itens }) => [...this.respostas.dadosDo(itens)]));
  });
  private readonly reenvioAberto = computed(
    () => (this.gravacao.emCurso() ?? this.gravacao.semConfirmacao()) !== null,
  );
  protected readonly paraReenviar = computed<FormularioDoReenvio | null>(() => {
    const envio = this.envio();
    const documentos = this.documentos();
    if (!envio || !documentos) return null;
    return {
      envio,
      documentos,
      dados: this.dados(),
      podeMudar: !this.reenvioAberto() && !this.atualizacao.faltaRelerOEnvio(),
      comArquivoSemReenvio: this.comArquivoSemReenvio(),
      comRespostaSemReenvio: this.comRespostaSemReenvio(),
    };
  });
  /** Enquanto um reenvio não tem desfecho, o servidor pode ter recebido os itens. */
  private readonly comArquivoSemReenvio = computed<ReadonlySet<string>>(() => {
    const documentos = this.documentos();
    if (!documentos || this.reenvioAberto()) return new Set();
    return itensComArquivoSemReenvio(this.itens(), documentos);
  });
  private readonly comRespostaSemReenvio = computed<ReadonlySet<string>>(() =>
    this.reenvioAberto() ? new Set() : this.respostas.semReenvio(this.itens()),
  );
  private readonly doReenvio = computed(() => {
    const documentos = this.documentos();
    return documentos ? this.itens().map((item) => documentoDoItem(item, documentos)) : [];
  });
  /** Há arquivo anexado que só vale depois do reenvio. */
  readonly haArquivoNaoReenviado = computed(() => this.doReenvio().some((d) => d?.temArquivoNovo));
  readonly haRespostaNaoReenviada = computed(() => this.respostas.haPorReenviar(this.itens()));

  protected readonly abertura = acompanharLeitura({
    falha: computed(() => {
      const estado = this.leitura.estado();
      return estado.tipo === 'falha' ? estado.mensagem : null;
    }),
    pendente: computed(() => this.leitura.estado().tipo === 'carregando'),
    recusada: computed(() => this.leitura.estado().tipo === 'inexistente'),
    recarregar: () => this.leitura.abrir(this.formulario().identificacao),
    destino: () => this.host.querySelector('h2'),
  });
  protected readonly releitura = acompanharLeitura({
    falha: this.atualizacao.falha,
    pendente: this.atualizacao.relendo,
    recarregar: () => this.atualizacao.reler(),
    destino: () => this.host.querySelector('h2'),
  });

  constructor() {
    this.abrirQuandoHouverOQueReenviar();
    this.atualizacao.acompanhar();
    this.acompanharOsArquivos();
    this.acompanharOsPedidos();
    this.verificacao.acompanhar(() => {
      this.atualizacao.respondidas();
      return this.doReenvio().some((d) => d?.novoEmVerificacao);
    });
  }

  protected resultadoDe(pedidoId: string): ResultadoDoReenvio | null {
    const resultado = this.gravacao.resultado();
    return resultado?.pedidoId === pedidoId ? resultado : null;
  }

  protected esperaDe(pedidoId: string): string | null {
    const relendo = this.atualizacao.relendo();
    return esperaDoReenvio({
      pedidoId,
      emCurso: this.gravacao.emCurso(),
      semConfirmacao: this.gravacao.semConfirmacao(),
      comArquivo: this.envio()?.ocupado() ?? false,
      desatualizado: relendo || this.atualizacao.bloqueada(),
      comFalha: !relendo && this.atualizacao.falha() !== null,
    });
  }

  private abrirQuandoHouverOQueReenviar(): void {
    let aberto = false;
    effect(() => {
      if (aberto || !this.haOQueReenviar()) return;
      aberto = true;
      untracked(() => this.leitura.abrir(this.formulario().identificacao));
    });
  }

  /** O fim de cada envio ou remoção: o prazo pode ter mudado, e o resultado anterior não vale mais. */
  private acompanharOsArquivos(): void {
    effect(() => {
      if (!this.envio()?.encerradas()) return;
      untracked(() => {
        this.gravacao.esquecerResultado();
        this.verificacao.recomecar();
        this.pedidos.relerEmSegundoPlano();
      });
    });
  }

  private acompanharOsPedidos(): void {
    let emVerificacao: readonly string[] = [];
    effect(() => {
      const itens = this.itens();
      const antes = emVerificacao;
      emVerificacao = itens
        .filter((item) => item.codigoDaSituacao === Codigo.EM_VERIFICACAO)
        .map((item) => item.itemDoPedidoId);
      const terminou = antes.some((id) => !emVerificacao.includes(id));
      untracked(() => {
        this.gravacao.conferirSemConfirmacao(itens);
        if (terminou) this.verificacaoTerminou();
      });
    });
  }

  /** O arquivo recusado volta a poder ser trocado: o formulário aberto antes do resultado não o mostra. */
  private verificacaoTerminou(): void {
    this.gravacao.esquecerResultado();
    if (this.leitura.carregada() !== null) this.atualizacao.reler();
  }

  /** Com um arquivo ou um reenvio em andamento, a leitura do fim dele já traz a situação. */
  private consultarVerificacao(): void {
    if (this.gravacao.emCurso() !== null || this.atualizacao.bloqueada()) this.verificacao.adiar();
    else this.atualizacao.reler();
  }
}
