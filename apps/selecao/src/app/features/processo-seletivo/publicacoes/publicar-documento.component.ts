import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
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
  ProblemI18nService,
  isApiOk,
  type ProblemDetails,
  ChaveDeSubstituicao,
  comChave,
  type RespostaDoComando,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { TipoAtoPublicadoDto } from '@uniplus/shared-data/publicacoes';
import {
  FinalidadeDoDocumentoCodigo,
  DocumentosEAtosDoProcessoApi,
  type AtoDoProcessoDto,
  type AtoPublicadoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  ConfirmDialogComponent,
  DrawerComponent,
  FileUploadComponent,
  levarOPrimeiroAvisoAVista,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { idsDeDescricao } from '@uniplus/shared-utils';

import {
  TAMANHO_MAXIMO_DO_ANEXO_MB,
  tipoDeMidiaDoPdf,
  nomeInicialDoAnexo,
  tipoDeMidiaDoAnexo,
} from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { AnexosDaPublicacaoComponent } from './anexos-da-publicacao.component';
import { rotuloDoAto } from './apresentacao-do-ato';
import { mensagemDoErroDoCampo, type CampoDoFormulario } from './campos-da-publicacao';
import { ConfirmacaoSemCalculoComponent } from './confirmacao-sem-calculo.component';
import { montarEnvio, type EnvioDaPublicacao, type OrigemDoEnvio } from './envio-da-publicacao';
import { EnviosDeArquivos, type DependenciasDosEnvios } from './envios-de-arquivos';
import {
  ajustarObrigatoriedade,
  criarFormularioDaPublicacao,
  descartarRecusasDoServidor,
  esvaziar,
  marcarRecusasDoServidor,
  mudancasDosDados,
} from './formulario-da-publicacao';
import { impedimentosDosArquivos } from './impedimentos-da-publicacao';
import {
  atoDaCorrecao,
  escolheOTipo,
  itemDo,
  politicaDo,
  tituloDa,
  type ModoDaPublicacao,
} from './modo-da-publicacao';
import { ESPERA_DA_PUBLICACAO } from './motivos-de-espera';
import { nomeDoProduto, rotuloDoPapel } from './previstos-do-edital';
import { distribuirRecusaDaPublicacao } from './recusa-da-publicacao';
import { separarRecusaSemCalculo } from './recusa-sem-calculo';

const TAMANHO_MAXIMO_DO_PRINCIPAL_MB = TAMANHO_MAXIMO_DO_ANEXO_MB;
const TIPO_DE_MIDIA_DO_PRINCIPAL = 'application/pdf';

/**
 * O formulário lateral que publica um documento avulso do processo, corrige um ato já publicado
 * ou publica um item que o edital declara, com a política de divulgação do certame quando o item é
 * resultado.
 *
 * O servidor decide o que vale: quais tipos servem a documento avulso, a vigência, a cadeia de
 * correção e os documentos. A tela oferece o que o catálogo declara, avisa antes do que não se
 * desfaz e mostra a recusa sem perder o que foi preenchido nem os arquivos já enviados.
 */
@Component({
  selector: 'sel-publicar-documento',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    ConfirmDialogComponent,
    DateBrPipe,
    DrawerComponent,
    FileUploadComponent,
    SpinnerComponent,
    AnexosDaPublicacaoComponent,
    ConfirmacaoSemCalculoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  providers: [AnexosDoEdital],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publicar-documento.component.html',
  styleUrl: './publicar-documento.component.css',
})
export class PublicarDocumentoComponent {
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly envios = inject(AnexosDoEdital);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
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

  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly espera = ESPERA_DA_PUBLICACAO;
  protected readonly tamanhoMaximoDoPrincipalMb = TAMANHO_MAXIMO_DO_PRINCIPAL_MB;
  protected readonly apenasPdf: readonly string[] = [TIPO_DE_MIDIA_DO_PRINCIPAL];
  protected readonly rotuloDoAto = rotuloDoAto;

  protected readonly form = criarFormularioDaPublicacao();

  protected readonly principal = this.listaDeEnvios({
    tipoDeMidiaDe: tipoDeMidiaDoPdf,
    recusaDoFormato: 'O documento principal precisa ser um PDF.',
  });

  protected readonly anexos = this.listaDeEnvios({
    tipoDeMidiaDe: tipoDeMidiaDoAnexo,
    recusaDoFormato: 'O formato do arquivo não é aceito para anexo.',
  });

  protected readonly publicando = signal(false);
  protected readonly recusa = signal<readonly string[]>([]);
  protected readonly confirmando = signal(false);
  protected readonly tentouEnviar = signal(false);
  /** As razões que a API deu ao pedir a confirmação de publicar sem cálculo; `null` sem o pedido. */
  protected readonly razoesSemCalculo = signal<readonly string[] | null>(null);

  protected readonly impedimentos = computed(() =>
    this.tentouEnviar()
      ? impedimentosDosArquivos({
          principal: this.principal,
          anexos: this.anexos,
          semAtoParaCorrigir: this.escolheOAtoCorrigido() && this.atosCorrigiveis().length === 0,
        })
      : [],
  );

  private chave = new ChaveDeSubstituicao();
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
    confirmacaoSemCalculo: this.razoesSemCalculo() !== null,
  }));

  protected readonly resumoVisivel = computed(
    () => this.recusa().length > 0 || this.impedimentos().length > 0,
  );

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      const modo = untracked(() => this.modo());
      untracked(() => this.iniciar(modo));
    });
    this.acompanharObrigatoriedadeDosCampos();
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.recusa.set([]));
    mudancasDosDados(this.form)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.desmarcarSemCalculo());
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
    if (this.publicando()) return;

    this.tentouEnviar.set(true);
    this.recusa.set([]);
    descartarRecusasDoServidor(this.form);
    this.form.markAllAsTouched();

    if (!this.podeConfirmar()) return;
    this.confirmando.set(true);
  }

  private podeConfirmar(): boolean {
    if (this.impedimentos().length > 0) {
      this.focarDepoisDeRenderizar(() => this.resumo()?.nativeElement);
      return false;
    }
    if (this.form.invalid) {
      this.focarDepoisDeRenderizar(() => this.primeiroInvalido());
      return false;
    }
    return true;
  }

  protected async publicar(): Promise<void> {
    const principal = this.principal.confirmados()[0];
    if (principal === undefined || this.publicando()) return;

    const { resultado, inconclusiva } = await this.enviarPublicacao(
      montarEnvio(this.origemDoEnvio(), principal.documentoAPublicarId),
    );
    if (isApiOk(resultado)) {
      this.concluirPublicacao();
    } else {
      this.mostrarRecusa(resultado.problem, inconclusiva);
    }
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
    this.publicando.set(false);
    this.form.enable({ emitEvent: false });
    return resposta;
  }

  private concluirPublicacao(): void {
    this.notificacoes.success(
      'Documento publicado',
      'Ele já aparece na lista de documentos publicados.',
    );
    this.aberto.set(false);
    this.publicado.emit();
  }

  private listaDeEnvios(
    formato: Pick<DependenciasDosEnvios, 'tipoDeMidiaDe' | 'recusaDoFormato'>,
  ): EnviosDeArquivos {
    return new EnviosDeArquivos({
      ...formato,
      travada: () => this.publicando(),
      finalidade: FinalidadeDoDocumentoCodigo.DOCUMENTO_DE_ATO,
      processoId: () => this.processoId(),
      servicoDeAnexos: this.envios,
      explicar: (problema) => this.problemI18n.resolve(problema).title,
      nomeInicial: nomeInicialDoAnexo,
      aoEditar: () => this.aoEditarOsArquivos(),
    });
  }

  private aoEditarOsArquivos(): void {
    this.recusa.set([]);
    this.desmarcarSemCalculo();
  }

  private iniciar(modo: ModoDaPublicacao | null): void {
    this.principal.descartar();
    this.anexos.descartar();
    this.chave = new ChaveDeSubstituicao();
    this.recusa.set([]);
    this.tentouEnviar.set(false);
    this.confirmando.set(false);
    this.razoesSemCalculo.set(null);

    esvaziar(this.form);

    if (modo?.tipo === 'correcao' && this.tipos().length === 1) {
      this.form.controls.tipoAtoCodigo.setValue(this.tipos()[0].codigo);
    }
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
    };
  }

  private mostrarRecusa(problema: ProblemDetails, inconclusiva: boolean): void {
    const semCalculo = separarRecusaSemCalculo(problema);
    if (semCalculo !== null) this.pedirConfirmacaoSemCalculo(semCalculo.razoes);
    const recusa = distribuirRecusaDaPublicacao(semCalculo?.restante ?? problema, {
      motivo: this.problemI18n.resolve(problema).title,
      exigencias: this.exigencias(),
      inconclusiva,
    });
    marcarRecusasDoServidor(this.form, recusa.dosCampos);
    this.recusa.set(recusa.mensagens);
    this.focarDepoisDeRenderizar(() => this.resumo()?.nativeElement ?? this.primeiroInvalido());
  }

  /** A caixa passa a ser obrigatória antes de receber a recusa da API. */
  private pedirConfirmacaoSemCalculo(razoes: readonly string[]): void {
    this.razoesSemCalculo.set(razoes);
    ajustarObrigatoriedade(this.form, this.exigencias());
  }

  private desmarcarSemCalculo(): void {
    this.form.controls.publicacaoSemCalculoConfirmada.setValue(false);
  }

  private primeiroInvalido(): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
  }

  private focarDepoisDeRenderizar(alvo: () => HTMLElement | null | undefined): void {
    afterNextRender(
      () => {
        alvo()?.focus();
        levarOPrimeiroAvisoAVista(this.host.nativeElement);
      },
      { injector: this.injector },
    );
  }
}
