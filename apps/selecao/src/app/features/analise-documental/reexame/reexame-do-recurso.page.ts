import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  FalhaDeLeituraComponent,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
  SOMENTE_AS_MENSAGENS_DA_API,
  SpinnerComponent,
  ValorEmConsultaComponent,
  acompanharLeitura,
  mensagensDasRecusas,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { AberturaDoArquivo } from '../../comum-das-bancas/abertura-do-arquivo';
import { AtualizacaoComponent } from '../../comum-das-bancas/atualizacao.component';
import {
  ESCOLHAS_PERDIDAS,
  avisoDeSaida,
  confirmacaoDeSaidaCom,
} from '../../comum-das-bancas/confirmacao-de-saida';
import type { ResultadoDoEnvio } from '../../comum-das-bancas/envio-conferido';
import { EscritosPorCopiarComponent } from '../../comum-das-bancas/escritos-por-copiar.component';
import { OrigemDosArquivos } from '../../comum-das-bancas/origem-dos-arquivos';
import { SituacaoDoEnvioComponent } from '../../comum-das-bancas/situacao-do-envio.component';
import {
  CadastroRetiradoComponent,
  type RetiradaDoCadastro,
} from '../cadastro/cadastro-retirado.component';
import { DocumentosNaoPedidosComponent } from '../cadastro/documentos-nao-pedidos.component';
import { IdentificacaoDaPessoaCandidataComponent } from '../cadastro/identificacao-da-pessoa-candidata.component';
import { localDaRota } from '../local-da-rota';
import { rotaDaAnaliseDocumental } from '../rota-da-analise-documental';
import { ArquivosDoReexame } from './arquivos-do-reexame';
import { CONCLUSAO_REGISTRADA, avisoDaConclusao } from './aviso-da-conclusao';
import { ConclusaoDoReexameComponent } from './conclusao-do-reexame.component';
import { titulosAguardando } from './documento-do-reexame';
import { DocumentosDoReexameComponent } from './documentos-do-reexame.component';
import { EstadoDoReexame } from './estado-do-reexame';
import {
  EnvioDoReexame,
  MENSAGENS_DO_REEXAME,
  REEXAME_REGISTRADO,
  REEXAME_TALVEZ_REGISTRADO,
} from './envio-do-reexame';
import { LeituraDoReexame, type ReexameAAbrir } from './leitura-do-reexame';
import { providenciaDoReexame } from './providencia-do-reexame';
import {
  ATUALIZAR_REEXAME,
  NAO_DECIDE_O_RECURSO,
  TEXTOS_DA_ATUALIZACAO,
  textoDaSituacaoDoConjunto,
} from './textos-do-reexame';

const TITULO_NAO_CONCLUIDO = 'O reexame não foi concluído';

@Component({
  selector: 'sel-reexame-do-recurso-page',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    PageHeaderComponent,
    FalhaDeLeituraComponent,
    RegiaoDeAvisoComponent,
    SpinnerComponent,
    ValorEmConsultaComponent,
    CadastroRetiradoComponent,
    DocumentosNaoPedidosComponent,
    IdentificacaoDaPessoaCandidataComponent,
    ConclusaoDoReexameComponent,
    DocumentosDoReexameComponent,
    EscritosPorCopiarComponent,
    SituacaoDoEnvioComponent,
    AtualizacaoComponent,
  ],
  providers: [
    AberturaDoArquivo,
    EstadoDoReexame,
    EnvioDoReexame,
    LeituraDoReexame,
    { provide: OrigemDosArquivos, useClass: ArquivosDoReexame },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reexame-do-recurso.page.html',
})
export class ReexameDoRecursoPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly abertura = inject(AberturaDoArquivo);
  private readonly envioDoReexame = inject(EnvioDoReexame);
  protected readonly envio = this.envioDoReexame.envio;
  protected readonly mensagensDoEnvio = MENSAGENS_DO_REEXAME;
  protected readonly estado = inject(EstadoDoReexame);
  protected readonly leitura = inject(LeituraDoReexame);
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  private readonly areaDoResultado = viewChild.required<ElementRef<HTMLElement>>('resultado');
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
  protected readonly situacaoDoConjunto = computed(() => {
    const reexame = this.leitura.reexame();
    if (!reexame) return '';
    return textoDaSituacaoDoConjunto(reexame.situacao.codigo, titulosAguardando(reexame));
  });
  protected readonly aviso = signal('');
  private readonly aguardandoAviso = signal(false);
  protected readonly acompanhamento = acompanharLeitura({
    assunto: 'reexame',
    falha: this.leitura.falha,
    pendente: this.leitura.carregando,
    recarregar: () => this.leitura.tentarDeNovo(),
    registro: this.chave,
    destino: () => this.host.nativeElement.querySelector('h1'),
    recusada: computed(() => this.leitura.retirada() !== null),
  });
  protected readonly atualizar = async () => {
    const resultado = await this.leitura.atualizar();
    if (resultado === 'mudou') this.limparAviso();
    return resultado;
  };
  protected readonly escritos = this.estado.escritosForaDoEnvio;
  private readonly avisoDeSaida = computed(() => {
    if (this.leitura.retirada()) return '';
    const pendente = this.envio.emAndamento();
    return avisoDeSaida(
      pendente ? [REEXAME_TALVEZ_REGISTRADO] : [],
      !pendente && this.estado.temDigitadoPorEnviar() ? [ESCOLHAS_PERDIDAS] : [],
    );
  });
  readonly confirmarSaida = confirmacaoDeSaidaCom(this.avisoDeSaida);

  constructor() {
    this.envio.acompanhar((resultado) => this.reagir(resultado));
    inject(DestroyRef).onDestroy(() => {
      this.envio.descartar();
    });
    this.acompanharPedido();
    this.acompanharReexame();
    this.acompanharEnvio();
    this.acompanharAviso();
    this.reagirALeitura();
  }

  protected data(instante: string): string {
    return formatarDataBr(instante, 'datetime');
  }

  private acompanharPedido(): void {
    effect(() => {
      const pedido = this.pedido();
      untracked(() => this.abrir(pedido));
    });
  }

  private acompanharReexame(): void {
    effect(() => {
      const reexame = this.leitura.reexame();
      if (reexame) untracked(() => this.estado.sincronizar(reexame));
    });
  }

  private acompanharEnvio(): void {
    effect(() => {
      if (this.envio.situacao() === 'enviando') untracked(() => this.limparAviso());
    });
  }

  private acompanharAviso(): void {
    effect(() => {
      const aguardando = this.aguardandoAviso();
      const carregando = this.leitura.carregando();
      if (aguardando && !carregando) untracked(() => this.decidirAviso());
    });
  }

  private decidirAviso(): void {
    this.aguardandoAviso.set(false);
    if (this.leitura.retirada()) return;
    const reexame = this.leitura.reexame();
    const texto = reexame
      ? avisoDaConclusao(reexame)
      : this.leitura.falha()
        ? CONCLUSAO_REGISTRADA
        : '';
    this.aviso.set(texto);
    if (texto) this.anunciar(texto);
  }

  private limparAviso(): void {
    this.aviso.set('');
    this.aguardandoAviso.set(false);
    this.anunciador.dizer('');
  }

  private reagirALeitura(): void {
    effect(() => {
      const retirada = this.leitura.retirada();
      if (retirada) untracked(() => this.encerrar(retirada));
    });
  }

  private abrir(pedido: ReexameAAbrir): void {
    this.limparAviso();
    this.abertura.descartar();
    this.envio.descartar();
    this.estado.limpar();
    this.leitura.abrir(pedido);
  }

  private reagir(resultado: ResultadoDoEnvio): void {
    if (resultado === 'aceito' || resultado === 'registrado') this.confirmarRegistro();
    else if (resultado === 'recusado') this.reagirARecusa();
    else if (resultado === 'diferente' || resultado === 'nao-registrado') this.leitura.reler();
    else if (resultado === 'sem-acesso') this.reagirSemAcesso();
    if (!['sem-consulta', 'nao-registrado'].includes(resultado)) this.estado.descartarEnvio();
  }

  private confirmarRegistro(): void {
    if (this.leitura.retirada()) {
      this.leitura.informarNaRetirada(REEXAME_REGISTRADO);
      return;
    }
    this.aviso.set('');
    this.aguardandoAviso.set(true);
    this.estado.confirmarEnvio();
    this.leitura.concluir();
  }

  private reagirARecusa(): void {
    const problema = this.envio.recusa()?.problema;
    if (!problema) return;
    const providencia = providenciaDoReexame(problema, this.estado.pendentes());
    if (providencia === 'retirar') this.retirarPelaRecusa(problema);
    else if (providencia === 'conferir') void this.leitura.conferirAcesso(TITULO_NAO_CONCLUIDO);
    else if (providencia === 'reler') this.leitura.reler();
  }

  private retirarPelaRecusa(problema: ProblemDetails): void {
    this.leitura.retirar({
      titulo: TITULO_NAO_CONCLUIDO,
      mensagens: mensagensDasRecusas(problema, SOMENTE_AS_MENSAGENS_DA_API),
    });
  }

  private reagirSemAcesso(): void {
    if (this.leitura.retirada()) return;
    void this.leitura.conferirAcesso();
  }

  private anunciar(aviso: string): void {
    this.anunciador.dizer(aviso);
    afterNextRender(() => this.areaDoResultado().nativeElement.focus(), {
      injector: this.injector,
    });
  }

  /** O reexame não é lido de novo nesta tela, e o arquivo que ainda chegar não se abre. */
  private encerrar(retirada: RetiradaDoCadastro): void {
    this.limparAviso();
    this.leitura.retirar(retirada);
    this.estado.retirarDados();
    this.envio.encerrarAcesso();
    this.abertura.descartar();
  }
}
