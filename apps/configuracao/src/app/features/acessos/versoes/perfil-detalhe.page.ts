import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  untracked,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { EtapaDaVersao, type PerfilDto } from '@uniplus/shared-data/autorizacao';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { RecusaDaLeituraComponent } from '../../../shared/recusa-da-leitura';
import { EdicaoDosPerfis } from '../edicao-dos-perfis';
import { MotivoDialogComponent } from '../motivo-dialog.component';
import { PerfilFormularioComponent } from '../perfil-formulario.component';
import {
  avisoDaVersaoDoLink,
  encerradaForaDoAvisoDoLink,
  TITULO_DO_AVISO_DA_VERSAO,
} from './aviso-da-versao-do-link';
import { CancelamentoDaVersao } from './cancelamento-da-versao';
import { ContencaoDoPerfil } from './contencao-do-perfil';
import type { AcaoDaContencao } from './textos-da-contencao';
import { destacarAVersaoPendente } from './destaque-da-versao';
import { DocumentoDaVersaoService } from './documento-da-versao.service';
import {
  acoesDoPerfil,
  etiquetasDoDetalhe,
  resumoDoDetalhe,
  type PermissoesDaContencao,
} from './estado-do-perfil';
import { EscritaDoPerfil } from './escrita-do-perfil';
import { JanelaAbertaComponent } from './janela-aberta.component';
import { LeituraDosPerfis } from './leitura-dos-perfis';
import { PerfilDetalheStore } from './perfil-detalhe.store';
import { PROVEDORES_DE_ESCRITA_DE_PERFIS } from './provedores-de-perfis';
import { ReenvioDoDocumento } from './reenvio-do-documento';
import { RemocaoDePermissoes } from './remocao-de-permissoes';
import { RemocaoDialogComponent } from './remocao-dialog.component';
import { SituacaoDoPerfilComponent } from './situacao-do-perfil.component';
import { SuspensaoDoPerfilComponent } from './suspensao-do-perfil.component';
import { TrilhaDaContencaoComponent } from './trilha-da-contencao.component';
import { VersaoEmVigorComponent } from './versao-em-vigor.component';
import { VersaoPendenteComponent } from './versao-pendente.component';
import { devolverFocoAoTitulo } from './foco-ao-titulo';

type DesfechoDaAbertura = Awaited<ReturnType<DocumentoDaVersaoService['abrir']>>;

const ID_DO_TITULO = 'cfg-perfis-titulo';
const ACAO_DE_RETOMADA: Readonly<Record<EtapaDaVersao, AcaoDaContencao>> = {
  [EtapaDaVersao.GESTAO_DE_ACESSOS]: 'retomar_gestao_de_acessos',
  [EtapaDaVersao.PROTECAO_DE_DADOS]: 'retomar_protecao_de_dados',
};

/** Um perfil: a versão em vigor, a pendente de aprovação e as ações que o estado dele permite. */
@Component({
  selector: 'cfg-perfil-detalhe-page',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    RouterLink,
    AlertComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    JanelaAbertaComponent,
    SpinnerComponent,
    MotivoDialogComponent,
    PerfilFormularioComponent,
    RecusaDaLeituraComponent,
    RemocaoDialogComponent,
    SituacaoDoPerfilComponent,
    SuspensaoDoPerfilComponent,
    TrilhaDaContencaoComponent,
    VersaoEmVigorComponent,
    VersaoPendenteComponent,
  ],
  providers: [
    PerfilDetalheStore,
    { provide: LeituraDosPerfis, useExisting: PerfilDetalheStore },
    ...PROVEDORES_DE_ESCRITA_DE_PERFIS,
    CancelamentoDaVersao,
    ContencaoDoPerfil,
    RemocaoDePermissoes,
    ReenvioDoDocumento,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cfg-page' },
  templateUrl: './perfil-detalhe.page.html',
})
export class PerfilDetalhePage {
  /** Vem do parâmetro `:id` da rota. */
  readonly id = input.required<string>();

  /** Vem do parâmetro `:versaoId` da rota do link da versão; ausente na rota do perfil. */
  readonly versaoId = input<string>();

  protected readonly store = inject(PerfilDetalheStore);
  protected readonly escrita = inject(EscritaDoPerfil);
  protected readonly edicao = inject(EdicaoDosPerfis);
  protected readonly contencao = inject(ContencaoDoPerfil);
  protected readonly cancelamento = inject(CancelamentoDaVersao);
  protected readonly remocao = inject(RemocaoDePermissoes);
  protected readonly reenvio = inject(ReenvioDoDocumento);
  private readonly documentos = inject(DocumentoDaVersaoService);
  protected readonly idDoTitulo = ID_DO_TITULO;
  protected readonly perfil = this.store.perfil;
  protected readonly resumo = computed(() => {
    const perfil = this.perfil();
    return perfil === null ? null : resumoDoDetalhe(perfil);
  });
  protected readonly etiquetas = computed(() => {
    const resumo = this.resumo();
    return resumo === null ? [] : etiquetasDoDetalhe(resumo);
  });
  protected readonly tituloDoAvisoDaVersao = TITULO_DO_AVISO_DA_VERSAO;
  /** O erro à vista é o de abrir o documento, uma leitura; volta a falso quando o erro muda. */
  protected readonly erroDeAbertura = linkedSignal({
    source: () => this.escrita.erroDaAcao(),
    computation: () => false,
  });
  protected readonly avisoDaVersao = computed(() => {
    const perfil = this.perfil();
    return perfil === null ? null : avisoDaVersaoDoLink(perfil, this.versaoId());
  });
  protected readonly avisoDaUltimaEncerrada = computed(() => {
    const perfil = this.perfil();
    return perfil === null ? null : encerradaForaDoAvisoDoLink(perfil, this.versaoId());
  });
  private readonly permissoes = inject(PermissoesService);
  private readonly permissoesDaContencao = computed<PermissoesDaContencao>(() => ({
    gestaoDeAcessos: this.permissoes.tem(PERMISSAO.autorizacao.perfisManter),
    protecaoDeDados: this.permissoes.tem(PERMISSAO.autorizacao.perfisAprovarProtecaoDeDados),
  }));
  /** A trilha da contenção é leitura: abre também para quem só consulta as versões. */
  protected readonly podeVerATrilha = computed(
    () =>
      this.permissoesDaContencao().gestaoDeAcessos ||
      this.permissoesDaContencao().protecaoDeDados ||
      this.permissoes.tem(PERMISSAO.autorizacao.perfisConsultarVersoes),
  );
  protected readonly acoes = computed(() => {
    const resumo = this.resumo();
    return resumo === null ? null : acoesDoPerfil(resumo, this.permissoesDaContencao());
  });
  protected readonly acaoDeRetomada = ACAO_DE_RETOMADA;
  protected readonly leitura = acompanharLeitura({
    assunto: 'perfil',
    falha: this.store.falha,
    pendente: this.store.carregando,
    indisponivel: this.escrita.gravando,
    recusada: computed(() => this.store.recusa() !== null),
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById(ID_DO_TITULO),
    registro: computed(() => this.store.id() ?? null),
  });
  private destruida = false;
  private versaoDoEnvioGuardado: string | null = null;
  /** Cresce quando o perfil aberto muda: o documento pedido no anterior deixa de valer. */
  private geracaoDaAbertura = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destruida = true));
    effect(() => {
      const id = this.id();
      untracked(() => this.abrirPerfil(id));
    });
    effect(() => {
      const perfil = this.perfil();
      untracked(() => this.esquecerEnvioSeMudou(perfil));
    });
    devolverFocoAoTitulo(this.escrita.gravando, ID_DO_TITULO, this.id);
    destacarAVersaoPendente(this.versaoPendenteDoLink);
  }

  /** O que foi aberto, digitado ou enviado para um perfil não passa para outro. */
  private abrirPerfil(id: string): void {
    this.geracaoDaAbertura++;
    this.edicao.abandonar();
    this.contencao.abandonar();
    this.cancelamento.abandonar();
    this.remocao.abandonar();
    this.reenvio.abrirPerfil(id);
    this.escrita.erroDaAcao.set(null);
    this.store.id.set(id);
  }

  /** A versão pendente trocou: o arquivo guardado e a falha do envio anterior não valem para ela. */
  private esquecerEnvioSeMudou(perfil: PerfilDto | null): void {
    // Sem perfil lido (em andamento ou com falha), nada se sabe sobre a versão pendente.
    if (perfil === null) return;
    const versaoId = perfil.versaoPendente?.versaoId ?? null;
    if (versaoId === this.versaoDoEnvioGuardado) return;
    this.versaoDoEnvioGuardado = versaoId;
    this.reenvio.esquecerArquivo();
  }

  private readonly versaoPendenteDoLink = computed(() => {
    const versaoId = this.versaoId();
    return versaoId !== undefined && this.perfil()?.versaoPendente?.versaoId === versaoId
      ? versaoId
      : null;
  });
  protected readonly pendenteEhADoLink = computed(() => this.versaoPendenteDoLink() !== null);

  protected proporVersao(): void {
    const perfil = this.perfil();
    if (perfil === null) return;
    this.edicao.abrirProposta(perfil);
  }

  protected confirmarContencao(): void {
    void this.contencao.confirmar(this.id());
  }

  protected async abrirDocumento(versaoId: string): Promise<void> {
    this.escrita.erroDaAcao.set(null);
    const id = this.id();
    const geracao = this.geracaoDaAbertura;
    const aindaVale = () =>
      !this.destruida && geracao === this.geracaoDaAbertura && this.id() === id;
    const desfecho = await this.documentos.abrir(id, versaoId, aindaVale);
    if (aindaVale()) this.mostrarAbertura(desfecho);
  }

  private mostrarAbertura(desfecho: DesfechoDaAbertura): void {
    if (desfecho === 'bloqueada') {
      this.escrita.erroDaAcao.set(
        'O navegador bloqueou a abertura do documento. Libere as janelas e tente de novo.',
      );
    } else if (typeof desfecho === 'object') {
      this.escrita.erroDaAcao.set(desfecho.recusa);
      this.erroDeAbertura.set(true);
    }
  }

  protected enviarDocumento(arquivo: File | null): void {
    const versao = this.perfil()?.versaoPendente;
    if (versao) void this.reenvio.enviar(this.id(), versao, arquivo);
  }

  protected cancelarVersao(): void {
    const versao = this.perfil()?.versaoPendente;
    if (versao) void this.cancelamento.confirmar(this.id(), versao.versaoId);
  }
}
