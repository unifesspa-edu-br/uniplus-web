import { destinoDaRecusaDaBanca } from './bancas/destino-da-recusa-da-banca';
import { IdentificadorDaRetificacaoComponent } from './identificador-da-retificacao.component';
import { EntradasInvalidasDaRetificacao } from './entradas-invalidas-da-retificacao';
import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';
import { cicloNovoNaoDeclarado, recusaSoDaListaDeCiclosNovos } from './recusa-de-ciclo-novo';
import {
  ChangeDetectionStrategy,
  Component,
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertComponent,
  ConfirmDialogComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import {
  PermissaoDeEnviarARetificacao,
  TEXTO_SEM_PERMISSAO_DE_ENVIAR_A_RETIFICACAO,
  TEXTO_PERMISSAO_DE_ENVIAR_NAO_CONFIRMADA,
} from './permissao-de-enviar-a-retificacao';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { DatasDaRetificacaoComponent } from './datas-da-retificacao.component';
import { MotivoEAtoDaRetificacaoComponent } from './motivo-e-ato-da-retificacao.component';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { ArquivosDaRetificacaoComponent } from './arquivos-da-retificacao.component';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { LeituraDosAnexosDaVersaoVigente } from './leitura-dos-anexos-da-versao-vigente';
import { EnvioDaRetificacao } from './envio-da-retificacao.service';
import {
  AnaliseDaRetificacao,
  falhaGeografica,
  problemaDaAnalise,
} from './analise-da-retificacao.service';
import { ResumoDasDatasAlteradasComponent } from './resumo-das-datas-alteradas.component';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  ResumoDaPublicacaoComponent,
  TITULO_DA_FALHA_DE_PUBLICACAO,
} from './resumo-da-publicacao.component';
import { ConsultaDaVersaoPublicadaComponent } from './consulta-da-versao-publicada.component';
import { ConfirmacaoDaRetificacaoComponent } from './confirmacao-da-retificacao.component';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';
import { AvisoDaReleituraComponent } from './aviso-da-releitura.component';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { CiclosNovosDaRetificacao } from './ciclos-novos-da-retificacao';
import { CiclosNovosDaRetificacaoComponent } from './ciclos-novos-da-retificacao.component';
import { SaidaDaRetificacao } from './saida-da-retificacao.guard';
import { avisarAoFecharAJanelaEnquanto } from '../wizard/shared/aviso-ao-fechar-a-janela';
import {
  eRecusaLocalDaConferencia,
  focarPrimeiraRecusa,
  focarRecusaDeFormulario,
} from './foco-da-primeira-recusa';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { CarregarConfiguracaoPreparadaComponent } from './configuracao-preparada/carregar-configuracao-preparada.component';
import { ExigenciasDaRetificacaoComponent } from './exigencias/exigencias-da-retificacao.component';
import { ConversaoDasExigenciasNovas } from './exigencias/conversao-das-exigencias-novas.service';
import { VersoesAnteriores } from './exigencias/versoes-anteriores.service';
import { CatalogoDeDocumentos } from '../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeBancas } from '../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { BancasDaRetificacaoComponent } from './bancas/bancas-da-retificacao.component';
import { ResumoDasExigenciasAlteradasComponent } from './exigencias/resumo-das-exigencias-alteradas.component';
import { ResumoDasBancasAlteradasComponent } from './bancas/resumo-das-bancas-alteradas.component';
const TITULO_DA_FALHA: Record<string, string> = {
  idInvalido: 'Endereço inválido',
  naoEncontrado: 'Processo seletivo não encontrado',
  semPermissao: 'Sem permissão para retificar este processo',
};
@Component({
  selector: 'sel-retificacao-do-processo',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    ConfirmDialogComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    PageHeaderComponent,
    SpinnerComponent,
    CarregarConfiguracaoPreparadaComponent,
    DatasDaRetificacaoComponent,
    IdentificadorDaRetificacaoComponent,
    BancasDaRetificacaoComponent,
    CiclosNovosDaRetificacaoComponent,
    ExigenciasDaRetificacaoComponent,
    MotivoEAtoDaRetificacaoComponent,
    ArquivosDaRetificacaoComponent,
    ResumoDasDatasAlteradasComponent,
    ResumoDasExigenciasAlteradasComponent,
    ResumoDasBancasAlteradasComponent,
    ResumoDaPublicacaoComponent,
    ConfirmacaoDaRetificacaoComponent,
    ConsultaDaVersaoPublicadaComponent,
    FalhaDaApiComponent,
    AvisoDaReleituraComponent,
  ],
  providers: [
    LeituraDosPreliminaresAbertos,
    SaidaDaRetificacao,
    CiclosNovosDaRetificacao,
    RetificacaoEmEdicao,
    EntradasInvalidasDaRetificacao,
    VersoesAnteriores,
    ConversaoDasExigenciasNovas,
    CatalogoDeDocumentos,
    CatalogoDeFases,
    CatalogoDeBancas,
    LeituraDaVersaoVigente,
    AtoDaRetificacaoEmEdicao,
    ArquivosDaRetificacao,
    LeituraDosAnexosDaVersaoVigente,
    AnexosDoEdital,
    EnvioDaRetificacao,
    AnaliseDaRetificacao,
    PublicacaoDaRetificacao,
    PermissaoDeEnviarARetificacao,
    ReleituraDaRetificacao,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './retificacao-do-processo.page.html',
  styleUrl: './retificacao-do-processo.page.css',
})
export class RetificacaoDoProcessoPage {
  private readonly bancas = viewChild(BancasDaRetificacaoComponent);
  protected readonly preliminares = inject(LeituraDosPreliminaresAbertos);
  protected readonly saida = inject(SaidaDaRetificacao);
  private readonly catalogo = inject(CatalogoDeDocumentos);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injetor = inject(Injector);
  protected readonly focoDeBancaTradicional = computed(() => {
    const primeira = this.publicacao.recusas().find((item) => item.ordem === 0);
    if (!primeira || destinoDaRecusaDaBanca(primeira.codigo) === 'tipo') return false;
    if (primeira.campo.includes('/itensDeConferencia/')) return false;
    return (
      [...this.publicacao.recusasDasBancas().values()].some(
        (recusas) => recusas[0]?.ordem === primeira.ordem,
      ) &&
      !this.publicacao.recusasDasBancasRetiradas().some((recusa) => recusa.ordem === primeira.ordem)
    );
  });
  protected readonly leitura = inject(LeituraDaVersaoVigente);
  protected readonly edicao = inject(RetificacaoEmEdicao);
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  protected readonly nomeDoCampo = (campo: string): string =>
    this.publicacao.nomeDoCampo(campo) || 'Parte da configuração';
  protected readonly permissao = inject(PermissaoDeEnviarARetificacao);
  protected readonly textoSemPermissao = TEXTO_SEM_PERMISSAO_DE_ENVIAR_A_RETIFICACAO;
  protected readonly textoNaoConfirmado = TEXTO_PERMISSAO_DE_ENVIAR_NAO_CONFIRMADA;
  protected readonly releitura = inject(ReleituraDaRetificacao);
  protected readonly id = signal<string | null>(null);
  protected readonly mostrarFaltas = signal(false);
  protected readonly envioConcluido = signal(false);
  protected readonly confirmacaoVisivel = signal(false);
  protected readonly problemaDaAnalise = computed(() => {
    const problema = this.publicacao.analiseAtual() ? this.publicacao.analise.problema() : null;
    return problema ? problemaDaAnalise(problema) : null;
  });
  protected readonly falhaGeografica = computed(() => falhaGeografica(this.problemaDaAnalise()));
  protected readonly tituloDaFalhaDePublicacao = TITULO_DA_FALHA_DE_PUBLICACAO;
  protected readonly descarteVisivel = signal(false);
  protected readonly problemaDoEnvio = this.publicacao.problemaDoEnvio;
  protected readonly enderecoDaConsulta = computed(() => {
    const id = this.id();
    return id === null ? ['/processo-seletivo'] : ['/processo-seletivo', id];
  });
  private readonly falha = computed(() => {
    const estado = this.leitura.estado();
    return estado.estado === 'falha' ? estado : null;
  });
  /** A recusa que a tela mostra no lugar da edição: repetir a leitura daria o mesmo resultado. */
  protected readonly recusa = computed(() => {
    const falha = this.falha();
    const titulo = falha === null ? undefined : TITULO_DA_FALHA[falha.motivo];
    return falha === null || titulo === undefined ? null : { titulo, mensagem: falha.mensagem };
  });
  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() => {
      const falha = this.falha();
      return falha?.motivo === 'falhaTemporaria' ? falha.mensagem : null;
    }),
    pendente: computed(() => this.leitura.estado().estado === 'lendo'),
    recarregar: () => void this.leitura.recarregar(),
    destino: () => this.host.nativeElement.querySelector('h1'),
    recusada: computed(() => this.recusa() !== null),
  });
  protected readonly leituraDosPreliminares = acompanharLeitura({
    falha: computed(
      () => this.preliminares.falha()?.detail ?? this.preliminares.falha()?.title ?? null,
    ),
    pendente: this.preliminares.lendo,
    recarregar: () => this.preliminares.tentarDeNovo(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
  private readonly focoDoCicloPendente = signal(false);
  protected readonly processo = computed(() => {
    const estado = this.leitura.estado();
    return estado.estado === 'aberta' ? estado.processo : null;
  });
  protected readonly versao = computed(() => this.edicao.base()?.versao ?? null);
  private readonly retornoAConsulta = effect(() => {
    if (this.leitura.estado().estado === 'voltarAConsulta') {
      untracked(() => void this.router.navigate(this.enderecoDaConsulta(), { replaceUrl: true }));
    }
  });
  constructor() {
    this.rota.paramMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      const id = parametros.get('id');
      if (id !== null) this.abrirProcesso(id);
    });
    avisarAoFecharAJanelaEnquanto(this.saida.pendente);
    this.acompanharEnvio();
    this.acompanharPreliminares();
    this.acompanharCatalogo();
    effect(() => this.publicacao.arquivos.somenteConsulta.set(!this.permissao.podeEnviar()));
  }
  private acompanharPreliminares(): void {
    effect(() => {
      if (this.focoDoCicloPendente() && this.preliminares.conferida())
        queueMicrotask(() => this.focarListaPendente());
    });
  }
  private focarListaPendente(): void {
    if (!this.focoDoCicloPendente()) return;
    const lista = this.host.nativeElement.querySelector<HTMLElement>('#retificacao-ciclos-novos');
    if (lista) {
      this.focoDoCicloPendente.set(false);
      lista.focus();
    }
  }
  private acompanharCatalogo(): void {
    effect(() => {
      if (this.edicao.base()?.documento.documentosExigidos?.exigencias?.length)
        untracked(() => this.catalogo.carregar());
    });
  }
  private abrirProcesso(id: string): void {
    if (this.id() === id) return;
    const anterior = this.id();
    if (anterior !== null && !this.confirmarSaida()) {
      void this.router.navigate(['/processo-seletivo', anterior, 'retificacao'], {
        replaceUrl: true,
      });
      return;
    }
    this.limparAoTrocarProcesso();
    this.id.set(id);
    this.releitura.trocarProcesso(id);
    this.permissao.conferir(id);
    void this.leitura.ler(id);
  }
  private limparAoTrocarProcesso(): void {
    this.publicacao.reiniciar();
    this.envioConcluido.set(false);
    this.focoDoCicloPendente.set(false);
    this.preliminares.limpar();
    this.mostrarFaltas.set(false);
    this.confirmacaoVisivel.set(false);
    this.descarteVisivel.set(false);
  }
  confirmarSaida(): boolean {
    return this.saida.confirmar();
  }
  protected descartar(): void {
    if (this.publicacao.envio.bloqueiaEdicao()) return;
    this.edicao.descartar();
    if (this.publicacao.envio.estado().estado === 'versaoMudou') this.publicacao.limpar();
    else this.publicacao.reiniciar();
    this.preliminares.marcasRetiradas.set(false);
    this.focoDoCicloPendente.set(false);
    this.releitura.limparAvisos();
    this.mostrarFaltas.set(false);
  }
  private acompanharEnvio(): void {
    effect(() => {
      const envio = this.publicacao.envio.estado();
      const estado = envio.estado;
      if (estado === 'concluido') {
        untracked(() => this.concluirEnvio());
      } else if (estado === 'recusado' || estado === 'versaoMudou' || estado === 'naoConfirmado') {
        this.tratarRecusa(envio);
      }
    });
  }
  private concluirEnvio(): void {
    this.edicao.entradasInvalidas.limparTudo();
    this.envioConcluido.set(true);
    this.publicacao.reiniciar();
    void this.leitura.recarregar();
  }
  private tratarRecusa(envio: ReturnType<PublicacaoDaRetificacao['envio']['estado']>): void {
    const recusaDoCiclo = envio.estado === 'recusado' && cicloNovoNaoDeclarado(envio.problema);
    const recusaSoDaLista =
      envio.estado === 'recusado' && recusaSoDaListaDeCiclosNovos(envio.problema);
    this.focoDoCicloPendente.set(recusaSoDaLista);
    if (recusaDoCiclo) untracked(() => this.preliminares.tentarDeNovo());
    if (untracked(() => this.focoDeBancaTradicional())) return;
    afterNextRender(() => this.focarAposARecusa(recusaSoDaLista), { injector: this.injetor });
  }
  private focarAposARecusa(recusaSoDaLista: boolean): void {
    const estado = this.publicacao.envio.estado();
    const problema = 'problema' in estado ? estado.problema : null;
    if (focarRecusaDeFormulario(problema, this.publicacao.recusasDeFormulario())) return;
    const primeira = this.host.nativeElement.querySelector('[data-ordem-da-recusa="0"]');
    if (!primeira && this.focarCampoDaPrimeiraRecusa(eRecusaLocalDaConferencia(problema))) return;
    if (!primeira || !focarPrimeiraRecusa(this.host.nativeElement))
      this.focarRecusa(recusaSoDaLista);
  }
  private focarCampoDaPrimeiraRecusa(recusaLocal: boolean): boolean {
    const recusa = this.publicacao.recusas()[0];
    const dados = recusa && this.publicacao.dadosDoCampo(recusa.campo);
    const campo = dados && this.host.nativeElement.querySelector<HTMLElement>(`#${dados.id}`);
    if (!campo || (!recusaLocal && !campo.matches('input, select, textarea'))) return false;
    campo.focus();
    return document.activeElement === campo;
  }
  private focarRecusa(recusaSoDaLista: boolean): void {
    if (recusaSoDaLista && !this.focoDoCicloPendente()) return;
    if (recusaSoDaLista) this.focarListaPendente();
    if (!recusaSoDaLista || this.focoDoCicloPendente())
      this.host.nativeElement.querySelector<HTMLElement>('#resumo-da-falha')?.focus();
  }
  protected tentarPublicar(): void {
    if (!this.podeTentarPublicar()) return;
    this.mostrarFaltas.set(true);
    if (this.focarEntradaInvalida()) return;
    if (this.publicacao.faltas().length) {
      queueMicrotask(() =>
        this.host.nativeElement.querySelector<HTMLElement>('#resumo-das-faltas')?.focus(),
      );
      return;
    }
    void this.conferirAntesDePublicar();
  }
  private focarEntradaInvalida(): boolean {
    const entrada = this.edicao.entradasInvalidas.primeira();
    if (!entrada) return false;
    const campo = this.host.nativeElement.ownerDocument.getElementById(entrada.id);
    if (campo && !campo.closest('[hidden]')) campo.focus();
    else if (/^retificacao-(fase|etapa)-\d+-(inicio|fim)$/.test(entrada.id))
      afterNextRender(
        () => this.host.nativeElement.ownerDocument.getElementById(entrada.id)?.focus(),
        {
          injector: this.injetor,
        },
      );
    else this.bancas()?.focarEntrada(entrada.id);
    return true;
  }
  private async conferirAntesDePublicar(): Promise<void> {
    const corpo = this.publicacao.corpoDaAnalise();
    const base = this.edicao.base();
    if (!corpo || !base) return;
    await this.publicacao.analise.conferir(base.id, corpo, base.etag);
    if (this.edicao.entradasInvalidas.temAlguma()) return;
    const atual = this.publicacao.corpoDaAnalise();
    const baseAtual = this.edicao.base();
    if (!atual || !baseAtual || baseAtual.id !== base.id || baseAtual.etag !== base.etag) return;
    if (this.publicacao.concluirAnalise(base.id, atual, base.etag))
      this.confirmacaoVisivel.set(true);
  }
  protected readonly podeTentarPublicar = computed(
    () =>
      this.permissao.podeEnviar() &&
      this.releitura.inclusoesEmConflito().length === 0 &&
      !this.publicacao.envio.bloqueiaEdicao() &&
      !this.publicacao.analise.conferindo() &&
      this.publicacao.envio.estado().estado !== 'versaoMudou',
  );
  protected publicar(): void {
    const pedido = this.publicacao.pedido();
    const base = this.edicao.base();
    const corpo = this.publicacao.corpoDaAnalise();
    if (!this.permissao.podeEnviar() || !pedido || !base || !corpo) return;
    if (this.focarEntradaInvalida() || this.publicacao.faltas().length) return;
    if (!this.publicacao.analise.valida(base.id, corpo, base.etag)) {
      void this.conferirAntesDePublicar();
      return;
    }
    void this.publicacao.envio.enviar(base.id, pedido, base.etag);
  }
}
