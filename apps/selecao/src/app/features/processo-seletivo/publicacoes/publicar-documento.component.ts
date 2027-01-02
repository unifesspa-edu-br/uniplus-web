import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import {
  isApiOk,
  type ProblemDetails,
  ChaveDeSubstituicao,
  comChave,
  type RespostaDoComando,
  SignedUploadClient,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { TipoAtoPublicadoDto } from '@uniplus/shared-data/publicacoes';
import {
  DocumentosEAtosDoProcessoApi,
  type AtoDoProcessoDto,
  type AtoPublicadoDto,
} from '@uniplus/shared-data/selecao';
import {
  TAMANHO_MAXIMO_DO_DOCUMENTO_PRINCIPAL_MB,
  ArquivosDaPublicacao,
  type EnviosDeArquivos,
} from '@uniplus/shared-data/envio-de-documentos';
import {
  AlertComponent,
  DrawerComponent,
  FileUploadComponent,
  SpinnerComponent,
  recusaDoProblema,
} from '@uniplus/shared-ui/components';
import { DateBrPipe, TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { AberturaDeDocumento } from '../wizard/shared/abertura-de-documento';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { AnexosDaPublicacaoComponent } from './anexos-da-publicacao.component';
import { rotuloDoAto } from './apresentacao-do-ato';
import { mensagemDoErroDoCampo, type CampoDoFormulario } from './campos-da-publicacao';
import { montarEnvio, type EnvioDaPublicacao, type OrigemDoEnvio } from './envio-da-publicacao';
import {
  acompanharAssinanteDoDocumento,
  ajustarObrigatoriedade,
  criarFormularioDaPublicacao,
  descartarRecusasDoServidor,
  iniciarFormularioVazio,
  marcarRecusasDoServidor,
} from './formulario-da-publicacao';
import { impedimentosDaPublicacao } from './impedimentos-da-publicacao';
import {
  atoDaCorrecao,
  chamadaDo,
  faseDo,
  escolheOTipo,
  itemDo,
  politicaDo,
  tituloDa,
  type ModoDaPublicacao,
} from './modo-da-publicacao';
import { RotasDosArquivosDoAto } from './rotas-dos-arquivos-do-ato';
import { PoliticaDeDivulgacaoComponent } from './politica-de-divulgacao.component';
import { ESPERA_DA_PUBLICACAO } from './motivos-de-espera';
import { nomeDoProduto, rotuloDoPapel } from './previstos-do-edital';
import { textosDaPublicacao } from './publicacao-da-chamada';
import { distribuirRecusaDaPublicacao } from './recusa-da-publicacao';
import { LeituraParaPublicar } from './resultado-da-classificacao/leitura-para-publicar.service';
import { focarAvisoDaPublicacao, primeiroCampoInvalido } from './foco-da-publicacao';
import { dadosDaPublicacaoSemResposta, PublicacoesSemResposta } from './publicacao-sem-resposta';
import { ConfirmacaoDePublicacaoAntecipadaComponent } from './confirmacao-de-publicacao-antecipada.component';

const TIPO_DE_MIDIA_DO_PRINCIPAL = 'application/pdf';

@Component({
  selector: 'sel-publicar-documento',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DateBrPipe,
    DrawerComponent,
    FileUploadComponent,
    SpinnerComponent,
    AnexosDaPublicacaoComponent,
    MotivoDaIndisponibilidadeComponent,
    PoliticaDeDivulgacaoComponent,
    ConfirmacaoDePublicacaoAntecipadaComponent,
  ],
  providers: [AberturaDeDocumento, LeituraParaPublicar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publicar-documento.component.html',
  styleUrl: './publicar-documento.component.css',
})
export class PublicarDocumentoComponent {
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  protected readonly leitura = inject(LeituraParaPublicar);
  private readonly rotas = inject(RotasDosArquivosDoAto);
  protected readonly abertura = inject(AberturaDeDocumento);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destruicao = inject(DestroyRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  readonly processoId = input.required<string>();
  /** O que se publica; `null` com o formulário fechado. */
  readonly modo = input<ModoDaPublicacao | null>(null);
  /** Os tipos que o catálogo declara publicáveis como documento avulso e que vigoram hoje. */
  readonly tipos = input<readonly TipoAtoPublicadoDto[]>([]);
  /** Os atos que podem ser o corrigido de um ato novo. */
  readonly atosCorrigiveis = input<readonly AtoDoProcessoDto[]>([]);
  readonly aberto = model(false);

  /** O ato foi publicado pelo servidor. */
  readonly publicado = output<void>();
  /** O pedido voltou sem publicar, recusado ou sem resposta: quem hospeda relê a situação. */
  readonly naoPublicado = output<void>();
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly espera = ESPERA_DA_PUBLICACAO;
  protected readonly tamanhoMaximoDoPrincipalMb = TAMANHO_MAXIMO_DO_DOCUMENTO_PRINCIPAL_MB;
  protected readonly apenasPdf: readonly string[] = [TIPO_DE_MIDIA_DO_PRINCIPAL];
  protected readonly rotuloDoAto = rotuloDoAto;

  protected readonly form = criarFormularioDaPublicacao();
  protected readonly faseDoAto = computed(() => faseDo(this.modo()));
  private readonly rotasDoAto = computed(() =>
    this.rotas.para(this.processoId(), this.faseDoAto()),
  );

  private readonly arquivos = new ArquivosDaPublicacao({
    travada: () => this.publicando() || this.semResposta(),
    rotas: () => this.rotasDoAto(),
    upload: inject(SignedUploadClient),
    explicar: motivoDaRecusa,
    recusaDaRemocao: recusaDoProblema,
    aoEditar: () => this.recusa.set([]),
  });
  protected readonly principal = this.arquivos.principal;
  protected readonly anexos = this.arquivos.anexos;
  protected readonly publicando = signal(false);
  protected readonly semResposta = signal(false);
  protected readonly recusa = signal<readonly string[]>([]);
  protected readonly confirmando = signal(false);
  protected readonly tentouEnviar = signal(false);

  protected readonly chamada = computed(() => chamadaDo(this.modo()));
  protected readonly mostrarAssinante = computed(
    () => !this.chamada() && this.leitura.mostrarAssinante(this.processoId(), this.modo()),
  );
  protected readonly impedimentos = computed(() => {
    if (!this.tentouEnviar()) return [];
    const semAto = this.escolheOAtoCorrigido() && this.atosCorrigiveis().length === 0;
    return impedimentosDaPublicacao(this.arquivos, semAto, this.chamada() !== null);
  });

  private chave = new ChaveDeSubstituicao();
  private readonly publicacoesSemResposta = new PublicacoesSemResposta();
  private envioPendente: EnvioDaPublicacao | null = null;
  private readonly resumo = viewChild<ElementRef<HTMLElement>>('resumo');

  private readonly tipoEscolhido = toSignal(this.form.controls.tipoAtoCodigo.valueChanges, {
    initialValue: this.form.controls.tipoAtoCodigo.value,
  });

  protected readonly opcoesDeTipo = computed(() => this.tipos());
  protected readonly tipoSelecionado = computed(() =>
    this.opcoesDeTipo().find((tipo) => tipo.codigo === this.tipoEscolhido()),
  );
  protected readonly atoDaCorrecao = computed(() => atoDaCorrecao(this.modo()));
  protected readonly escolheOTipo = computed(() => escolheOTipo(this.modo()));
  protected readonly item = computed(() => itemDo(this.modo()));
  protected readonly documentoDoSistema = computed(() => this.leitura.estado() === 'com documento');
  protected readonly impedimentosDaLeitura = this.leitura.impedimentos;
  protected readonly mostrarOrientacao = computed(
    () =>
      this.chamada() !== null ||
      (this.item()?.decideClassificacao === true &&
        this.atoDaCorrecao() === null &&
        this.leitura.mostrarOrientacao()),
  );
  protected readonly politica = computed(() => politicaDo(this.modo()));
  protected readonly titulo = computed(() => tituloDa(this.modo()));

  protected readonly escolheOAtoCorrigido = computed(
    () => this.atoDaCorrecao() === null && this.tipoSelecionado()?.exigeAtoCorrigido === true,
  );
  protected readonly corrige = computed(
    () => this.atoDaCorrecao() !== null || this.escolheOAtoCorrigido(),
  );

  protected readonly rotuloDoPapel = rotuloDoPapel;
  protected readonly nomeDoProduto = nomeDoProduto;
  protected readonly semTipoParaCorrecao = computed(
    () => this.modo()?.tipo === 'correcao' && this.opcoesDeTipo().length === 0,
  );

  private readonly exigencias = computed(() => ({
    motivoDaCorrecao: this.corrige(),
    atoCorrigido: this.escolheOAtoCorrigido(),
    tipoDoAto: this.escolheOTipo(),
    confirmacaoDaPolitica: this.politica() !== null,
    assinante: this.chamada() === null,
  }));

  protected readonly resumoVisivel = computed(
    () => this.recusa().length > 0 || this.impedimentos().length > 0,
  );
  constructor() {
    this.leitura.acompanhar(this.aberto, this.modo, this.processoId);
    effect(() => {
      if (!this.aberto()) return;
      const modo = untracked(() => this.modo());
      untracked(() => this.iniciar(modo));
    });
    this.acompanharObrigatoriedadeDosCampos();
    acompanharAssinanteDoDocumento(this.form, this.documentoDoSistema, this.semResposta, this);
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.recusa.set([]));
  }

  private acompanharObrigatoriedadeDosCampos(): void {
    effect(() => {
      const exigencias = this.exigencias();
      untracked(() => ajustarObrigatoriedade(this.form, exigencias));
    });
  }

  protected fechar(): void {
    if (this.publicando()) return;
    this.aberto.set(false);
  }

  protected aoFechar(): void {
    this.confirmando.set(false);
  }

  protected solicitar(): void {
    if (this.publicando() || (!this.semResposta() && this.leitura.motivo())) return;
    if (this.envioPendente) {
      this.confirmando.set(true);
      return;
    }

    this.tentouEnviar.set(true);
    this.recusa.set([]);
    descartarRecusasDoServidor(this.form);
    this.form.markAllAsTouched();

    if (!this.podeConfirmar()) return;
    this.confirmando.set(true);
  }

  private podeConfirmar(): boolean {
    const faltaArquivo = this.impedimentos().length > 0;
    if (!faltaArquivo && !this.form.invalid) return true;
    this.focar(() =>
      faltaArquivo ? this.resumo()?.nativeElement : primeiroCampoInvalido(this.host.nativeElement),
    );
    return false;
  }

  private focar(alvo: () => HTMLElement | null | undefined): void {
    focarAvisoDaPublicacao(this.host.nativeElement, this.injector, alvo);
  }

  protected async publicar(): Promise<void> {
    const principal = this.principal.confirmados()[0];
    if (this.publicando() || (!this.semResposta() && this.leitura.motivo())) return;
    const envio =
      this.envioPendente ??
      (principal && montarEnvio(this.origemDoEnvio(), principal.documentoAPublicarId));
    if (!envio) return;

    const { resultado, inconclusiva } = await this.enviarPublicacao(envio);
    // A resposta de uma chamada que a pessoa já deixou não muda a tela da outra.
    if (this.destruicao.destroyed && this.chamada()) return;
    if (isApiOk(resultado)) this.concluirPublicacao();
    else this.mostrarRecusa(resultado.problem, inconclusiva);
  }

  protected erroDoCampo(campo: CampoDoFormulario): string | null {
    const controle = this.form.controls[campo];
    if (!(controle.touched || controle.dirty) || controle.errors === null) return null;

    return mensagemDoErroDoCampo(campo, controle.errors);
  }

  private async enviarPublicacao(
    envio: EnvioDaPublicacao,
  ): Promise<RespostaDoComando<AtoPublicadoDto>> {
    this.publicando.set(true);
    this.form.disable({ emitEvent: false });
    const resposta = await comChave(this.chave, envio.pedido, envio.enviar);
    this.registrarResposta(envio, resposta.inconclusiva);
    this.publicando.set(false);
    if (!resposta.inconclusiva) this.form.enable({ emitEvent: false });
    if (this.documentoDoSistema()) this.form.controls.assinante.disable({ emitEvent: false });
    return resposta;
  }

  private registrarResposta(envio: EnvioDaPublicacao, inconclusiva: boolean): void {
    this.envioPendente = inconclusiva ? envio : null;
    this.semResposta.set(inconclusiva);
    if (!inconclusiva) {
      this.publicacoesSemResposta.retirar(this.processoId(), this.modo());
      return;
    }
    const dados = dadosDaPublicacaoSemResposta(this.chave, envio, this.form, this.arquivos);
    this.publicacoesSemResposta.guardar(this.processoId(), this.modo(), dados);
  }

  private concluirPublicacao(): void {
    const { titulo, detalhe } = textosDaPublicacao(this.modo()).publicado;
    this.notificacoes.success(titulo, detalhe);
    this.aberto.set(false);
    this.publicado.emit();
  }

  /** Abre um arquivo já enviado deste formulário, pela mesma rota por onde ele foi. */
  protected async abrirEnviado(envios: EnviosDeArquivos, id: string): Promise<void> {
    const documentoId = envios
      .arquivos()
      .find((arquivo) => arquivo.id === id)?.documentoAPublicarId;
    if (documentoId === undefined) return;

    const processoId = this.processoId();
    const faseId = this.faseDoAto();
    await this.abertura.abrir(documentoId, {
      pedirAcesso: () => this.rotas.obterAcesso(processoId, faseId, documentoId),
      aindaVale: () => this.aberto(),
    });
  }

  private iniciar(modo: ModoDaPublicacao | null): void {
    this.abertura.abandonar();
    const pendente = this.publicacoesSemResposta.prepararFormulario(
      this.processoId(),
      modo,
      this.form,
      this.arquivos,
    );
    this.semResposta.set(!!pendente);
    this.chave = pendente?.chave ?? new ChaveDeSubstituicao();
    this.envioPendente = pendente?.envio ?? null;
    this.reiniciarEstadoDaPublicacao();
    if (pendente) return;
    iniciarFormularioVazio(this.form, modo, this.tipos());
  }

  private reiniciarEstadoDaPublicacao(): void {
    this.recusa.set([]);
    this.tentouEnviar.set(false);
    this.confirmando.set(false);
  }

  private origemDoEnvio(): OrigemDoEnvio {
    return {
      api: this.api,
      processoId: this.processoId(),
      item: this.item(),
      politicaExiste: this.politica() !== null,
      valores: this.form.getRawValue(),
      escolheAtoCorrigido: this.escolheOAtoCorrigido(),
      atoDaCorrecao: this.atoDaCorrecao(),
      anexos: this.anexos.confirmados(),
      chamada: this.chamada(),
      documentoDoResultado: this.leitura.documentoParaPublicar(),
    };
  }

  private mostrarRecusa(problema: ProblemDetails, inconclusiva: boolean): void {
    if (!inconclusiva) this.leitura.relerSeDesatualizado(problema);
    const recusa = distribuirRecusaDaPublicacao(problema, {
      motivo: motivoDaRecusa(problema),
      exigencias: this.exigencias(),
      inconclusiva,
      semConfirmacao: textosDaPublicacao(this.modo()).semConfirmacao,
    });
    marcarRecusasDoServidor(this.form, recusa.dosCampos);
    this.recusa.set(recusa.mensagens);
    this.focar(
      () => this.resumo()?.nativeElement ?? primeiroCampoInvalido(this.host.nativeElement),
    );
    this.naoPublicado.emit();
  }
}
