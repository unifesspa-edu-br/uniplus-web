import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { textoDoServidorPodeSerExibido, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  carregarEsquemasDoDocumento,
  type EsquemasDoDocumento,
} from '@uniplus/shared-data/selecao';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { DiagnosticoDaImportacaoComponent } from './diagnostico-da-importacao.component';
import { CadastroDoProcessoDoRascunhoComponent } from './cadastro-do-processo-do-rascunho.component';
import { ExclusaoDoRascunhoComponent } from './exclusao-do-rascunho.component';
import { ImportacaoDoDocumentoCorrigidoComponent } from './importacao-do-documento-corrigido.component';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { VisualizacaoDoDocumentoComponent } from './documento/visualizacao-do-documento.component';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
} from '@uniplus/shared-ui/components';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../wizard/shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { GravacaoDoProcesso } from '../wizard/shared/gravacao/gravacao-do-processo';
import { NumeracaoDasRespostasRecusadas } from '../wizard/shared/recusas/numeracao-das-respostas-recusadas';
import { RecusasDaPublicacao } from '../wizard/shared/recusas/recusas-da-publicacao.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { PROVIDERS_DA_PUBLICACAO } from '../wizard/passos/revisao/providers-da-publicacao';
import { OPERACOES_DE_PUBLICACAO } from '../wizard/passos/revisao/operacoes-de-publicacao';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { ConformidadeEstruturalComponent } from '../wizard/passos/revisao/secoes/conformidade-estrutural.component';
import { ConformidadeLegalComponent } from '../wizard/passos/revisao/secoes/conformidade-legal.component';
import { AvisosDaRevisaoComponent } from '../wizard/passos/revisao/avisos-da-revisao.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { fasesDoDocumento } from './fases-do-documento';
import { PublicacaoDoRascunhoComponent } from './publicacao-do-rascunho.component';
import { EnvioDoEdital } from '../wizard/shared/envio-do-edital.service';
import {
  AVISO_DE_ATO_DIGITADO,
  ConfirmacaoDeSaida,
} from '../wizard/shared/saida-com-ato-digitado.guard';
import { atoDigitadoPendente } from '../wizard/shared/ato-digitado';
import {
  acompanharLeituraDaProntidao,
  TITULO_DA_FALHA_DA_PRONTIDAO,
} from '../wizard/passos/revisao/leitura-da-prontidao';
import { MENSAGEM_DE_RASCUNHO_DESATUALIZADO } from './mensagem-de-rascunho-desatualizado';
import { avisarAoFecharAJanelaEnquanto } from '../wizard/shared/aviso-ao-fechar-a-janela';
import {
  ID_DO_MOTIVO_DA_PUBLICACAO,
  IDS_DO_MOTIVO_DA_PUBLICACAO,
  motivoDaPublicacaoImpedida,
} from './motivo-da-publicacao-impedida';

const AVISO_DE_PUBLICACAO_NAO_CONFIRMADA =
  'A publicação deste processo importado ainda não foi confirmada. Se sair, não será possível repetir este envio; confira se o processo foi publicado antes de publicar de novo.';

const AVISO_DE_CADASTRO_NAO_CONFIRMADO =
  'O cadastro deste processo importado ainda não foi confirmado. Se sair, confira se o processo foi cadastrado antes de tentar novamente.';

@Component({
  selector: 'sel-rascunho-importado',
  standalone: true,
  imports: [
    FalhaDaApiComponent,
    RouterLink,
    DiagnosticoDaImportacaoComponent,
    VisualizacaoDoDocumentoComponent,
    AlertComponent,
    FalhaDeLeituraComponent,
    ConformidadeEstruturalComponent,
    ConformidadeLegalComponent,
    AvisosDaRevisaoComponent,
    PublicacaoDoRascunhoComponent,
    ExclusaoDoRascunhoComponent,
    CadastroDoProcessoDoRascunhoComponent,
    ImportacaoDoDocumentoCorrigidoComponent,
  ],
  providers: [
    RascunhoAbertoService,
    DocumentoCorrigidoGuardado,
    EnvioDoEdital,
    ProcessoSeletivoStore,
    {
      provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO,
      useFactory: () => {
        const store = inject(ProcessoSeletivoStore);
        return computed(() => (store.salvando() ? ID_DO_MOTIVO_DA_PUBLICACAO : null));
      },
    },
    CadastroInicial,
    GravacaoDoProcesso,
    NumeracaoDasRespostasRecusadas,
    RecusasDaPublicacao,
    CatalogoDeFases,
    ...PROVIDERS_DA_PUBLICACAO,
    OperacoesDePublicacaoDoRascunho,
    { provide: OPERACOES_DE_PUBLICACAO, useExisting: OperacoesDePublicacaoDoRascunho },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rascunho-importado.page.html',
})
export class RascunhoImportadoPage {
  protected readonly idsDoMotivoDaPublicacao = IDS_DO_MOTIVO_DA_PUBLICACAO;
  protected readonly textoDoServidorPodeSerExibido = textoDoServidorPodeSerExibido;
  protected readonly tituloDaFalhaDaProntidao = TITULO_DA_FALHA_DA_PRONTIDAO;
  protected readonly mensagemDeRascunhoDesatualizado = MENSAGEM_DE_RASCUNHO_DESATUALIZADO;
  protected readonly leitura = inject(RascunhoAbertoService);
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly catalogo = inject(CatalogoDeFases);
  protected readonly prontidao = inject(ProntidaoDaPublicacao);
  protected readonly conferencia = inject(ConferenciaDaPublicacao);
  protected readonly operacoes = inject(OperacoesDePublicacaoDoRascunho);
  private readonly documentoGuardado = inject(DocumentoCorrigidoGuardado);
  private readonly cadastro = viewChild(CadastroDoProcessoDoRascunhoComponent);
  private readonly exclusao = viewChild(ExclusaoDoRascunhoComponent);
  protected readonly visualizacao = viewChild(VisualizacaoDoDocumentoComponent);
  readonly atoDigitadoPendente = atoDigitadoPendente(this.store);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly confirmacaoDeSaida = inject(ConfirmacaoDeSaida);
  private id = '';
  protected readonly esquemas = signal<EsquemasDoDocumento | null>(null);
  protected readonly falhaDosEsquemas = signal(false);
  protected readonly documentoCorrigido = signal(false);
  protected readonly motivoDaPublicacao = motivoDaPublicacaoImpedida(
    computed(() => !!this.esquemas()),
    computed(() => this.fases().codigosDesconhecidos.length > 0),
  );
  protected readonly erroDaLeitura = computed(() => {
    const estado = this.leitura.estado();
    return estado.tipo === 'falha' && estado.status !== 403 && estado.status !== 404
      ? 'Tente carregar o processo importado novamente.'
      : null;
  });
  private readonly problemaEmNovaTentativa = signal<ProblemDetails | null>(null);
  protected readonly leituraDoDocumento = acompanharLeitura({
    falha: this.erroDaLeitura,
    pendente: computed(() => this.leitura.estado().tipo === 'carregando'),
    recarregar: () => {
      const estado = this.leitura.estado();
      if (estado.tipo === 'falha') this.problemaEmNovaTentativa.set(estado.problema);
      this.carregar();
    },
    destino: () => this.titulo()?.nativeElement,
  });
  // O aviso só fica na tela para o processo da tentativa; ao trocar de processo ele é limpo.
  protected readonly avisoDaLeituraVisivel = computed(() => {
    const fase = this.leituraDoDocumento.fase();
    return (
      this.erroDaLeitura() !== null ||
      (fase === 'tentando' && this.problemaEmNovaTentativa() !== null)
    );
  });
  // O problema exibido: o atual quando há falha, e o guardado durante a nova tentativa.
  protected readonly problemaParaExibir = computed(() => {
    const estado = this.leitura.estado();
    return estado.tipo === 'falha' ? estado.problema : this.problemaEmNovaTentativa();
  });
  protected readonly leituraDosEsquemas = acompanharLeitura({
    falha: computed(() =>
      this.falhaDosEsquemas() ? 'Não foi possível carregar os rótulos da configuração.' : null,
    ),
    pendente: computed(() => !this.falhaDosEsquemas() && this.esquemas() === null),
    recarregar: () => void this.carregarEsquemas(),
    destino: () => document.getElementById('configuracao-titulo'),
  });
  protected readonly fases = computed(() => {
    const estado = this.leitura.estado();
    return fasesDoDocumento(
      estado.tipo === 'aberto' ? (estado.documento.cronograma?.fases ?? []) : [],
      this.catalogo.fases(),
    );
  });
  protected readonly leituraDaProntidao = acompanharLeituraDaProntidao(
    this.prontidao,
    this.conferencia,
  );
  protected readonly leituraDoCatalogo = acompanharLeitura({
    falha: this.catalogo.erro,
    pendente: this.catalogo.carregando,
    recarregar: () => this.catalogo.recarregar(),
    destino: () => document.getElementById('conferencia-titulo'),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.descartarRascunho());
    avisarAoFecharAJanelaEnquanto(computed(() => this.avisoDeSaida() !== null));
    this.carregarEsquemas();
    this.catalogo.carregar();
    effect(() => this.posicionarNaRevisao());
    effect(() => this.atualizarCronograma());
    effect(() => this.iniciarConferencia());
    effect(() => this.focarTitulo());
    this.rota.paramMap
      .pipe(takeUntilDestroyed())
      .subscribe((parametros) => this.abrirRascunho(parametros.get('id') ?? ''));
  }
  private descartarRascunho(): void {
    this.documentoGuardado.descartar();
    this.documentoCorrigido.set(false);
    this.operacoes.esquecerEnvio();
    this.store.reset();
  }
  private focarTitulo(): void {
    // Com tentativa em curso ou repetida do processo atual o foco é do botão; o título recebe o
    // foco quando a leitura assenta. A fase de uma tentativa de outro processo já não segura o foco.
    if (this.leituraDoDocumento.fase() !== 'inicial' && this.problemaEmNovaTentativa() !== null)
      return;
    this.leitura.estado();
    this.titulo()?.nativeElement.focus();
  }
  private abrirRascunho(id: string): void {
    if (!this.podeAbrirRascunho(id)) return;
    if (this.id && id !== this.id) {
      this.descartarRascunho();
      this.problemaEmNovaTentativa.set(null);
    }
    this.id = id;
    this.store.processoSeletivoId.set(id);
    this.carregar();
  }
  private podeAbrirRascunho(id: string): boolean {
    if (!this.id || id === this.id || this.podeSair()) return true;
    void this.router.navigate(['/processo-seletivo', 'rascunhos', this.id], { replaceUrl: true });
    return false;
  }
  podeSair(): boolean {
    const aviso = this.avisoDeSaida();
    if (aviso && !this.confirmacaoDeSaida.confirmar(aviso)) return false;
    return true;
  }
  private avisoDeSaida(): string | null {
    const tipo = this.operacoes.envio().tipo;
    if (this.saidaSemAviso(tipo)) return null;
    return (
      this.avisoDeOperacaoEmCurso() ?? (this.atoDigitadoPendente() ? AVISO_DE_ATO_DIGITADO : null)
    );
  }
  private avisoDeOperacaoEmCurso(): string | null {
    if (this.cadastro()?.cadastrando()) {
      return AVISO_DE_CADASTRO_NAO_CONFIRMADO;
    }
    if (!this.exclusao()?.excluindo() && this.operacoes.aguardaConfirmacao()) {
      return AVISO_DE_PUBLICACAO_NAO_CONFIRMADA;
    }
    if (!this.exclusao()?.excluindo() && this.store.salvando()) {
      return 'Há uma gravação em andamento. Se sair agora, confira o processo importado depois.';
    }
    return null;
  }
  private saidaSemAviso(tipo: string): boolean {
    return (
      !!this.cadastro()?.cadastrado() ||
      !!this.exclusao()?.excluido() ||
      this.store.processoForaDeRascunho() ||
      tipo === 'aceita'
    );
  }
  private posicionarNaRevisao(): void {
    if (this.leitura.estado().tipo !== 'aberto') return;
    untracked(() => this.store.goTo(this.store.totalDePassos - 1));
  }
  private atualizarCronograma(): void {
    const estado = this.leitura.estado();
    if (estado.tipo !== 'aberto' || this.catalogo.carregando() || this.catalogo.erro()) return;
    const fases = this.fases().fases;
    untracked(() =>
      this.store.patchSection('cronograma', { ...this.store.draft().cronograma, fases }),
    );
  }
  private iniciarConferencia(): void {
    const estado = this.leitura.estado();
    if (estado.tipo !== 'aberto' || this.catalogo.carregando()) return;
    untracked(
      () => void this.prontidao.recarregar(this.id, this.conferencia.dataReferenciaLegal()),
    );
  }
  protected async carregarEsquemas(): Promise<void> {
    this.falhaDosEsquemas.set(false);
    try {
      this.esquemas.set(await carregarEsquemasDoDocumento());
    } catch {
      this.falhaDosEsquemas.set(true);
    }
  }
  protected carregar(): void {
    if (!this.store.salvando() && !this.operacoes.aguardaConfirmacao())
      this.leitura.carregar(this.id);
  }
}
