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
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  type ValidatorFn,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { ChamadaPublicadaDto } from '@uniplus/shared-data/ingresso';
import {
  AlertComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  RecusaDoCampoComponent,
  EstadoDaLeituraComponent,
} from '@uniplus/shared-ui/components';
import { AvisoDasBancasComponent } from './aviso-das-bancas.component';
import { AvisosDaPublicacao } from './avisos-da-publicacao';
import { ConfirmarPublicacaoDialogComponent } from './confirmar-publicacao-dialog.component';
import { consultarProposta } from './consulta-da-proposta';
import { ConvocadosDaPropostaComponent } from './convocados-da-proposta.component';
import { SEM_PROCESSO_PUBLICADO, acharFaseDasChamadas } from './fase-das-chamadas';
import { faltamParaPublicar, NOME_DA_PERMISSAO_DE_CONSULTA } from './permissoes-da-publicacao';
import { PeriodoDoEnvioComponent } from './periodo-do-envio.component';
import { criarPublicacao } from './publicacao-da-chamada';
import { TotaisDaPropostaComponent } from './totais-da-proposta.component';
import { VinculosDaPropostaService } from './vinculos-da-proposta.service';

const numeroInteiro: ValidatorFn = ({ value }) =>
  value === null || Number.isInteger(value) ? null : { inteiro: true };

function novoFormulario() {
  const validadores = [Validators.required, Validators.min(1), numeroInteiro];
  return new FormGroup({ numero: new FormControl<number | null>(null, validadores) });
}

/** Os totais da próxima chamada de uma fase, para conferir antes de publicar. */
@Component({
  selector: 'ing-publicar-chamada',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    AlertComponent,
    AvisoDasBancasComponent,
    ConfirmarPublicacaoDialogComponent,
    ConvocadosDaPropostaComponent,
    EmptyStateComponent,
    EstadoDaLeituraComponent,
    PageHeaderComponent,
    PeriodoDoEnvioComponent,
    RecusaDoCampoComponent,
    TotaisDaPropostaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [VinculosDaPropostaService],
  templateUrl: './publicar-chamada.page.html',
})
export class PublicarChamadaPage {
  readonly processoId = input.required<string>();
  readonly faseChave = input.required<string>();

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly titulo = () => this.elemento.nativeElement.querySelector('h1');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campoDoNumero');

  protected readonly semProcesso = SEM_PROCESSO_PUBLICADO;
  protected readonly fase = acharFaseDasChamadas({
    processoId: this.processoId,
    faseChave: this.faseChave,
    destino: this.titulo,
  });
  protected readonly consulta = consultarProposta({
    endereco: this.fase.endereco,
    destino: this.titulo,
  });
  protected readonly podeConferir = inject(PermissoesService).temAlguma(
    PERMISSAO.ingresso.convocacoesConsultar,
  );
  private readonly permissoes = inject(PermissoesService);
  protected readonly acessosQueFaltam = computed(() => faltamParaPublicar(this.permissoes));
  private readonly chaveDaPagina = computed(() => `${this.processoId()}|${this.faseChave()}`);
  protected readonly publicacao = criarPublicacao(this.fase.endereco, this.chaveDaPagina);
  protected readonly nomeDaConsulta = NOME_DA_PERMISSAO_DE_CONSULTA;
  /** O envio já feito mostra o resultado, mesmo que a conta perca o acesso antes da resposta. */
  protected readonly confirmacaoNaTela = computed(
    () => this.acessosQueFaltam().length === 0 || this.publicacao.pedido.envio.enviando(),
  );
  /** O número da chamada publicada que a conta não pode abrir. */
  protected readonly publicadaSemAbrir = linkedSignal<string, number | null>({
    source: this.chaveDaPagina,
    computation: () => null,
  });
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly avisosDaPublicacao = inject(AvisosDaPublicacao);
  /** O curso cuja lista está aberta. Fica só na tela, nunca no endereço. */
  protected readonly cursoAberto = linkedSignal<number | null, string | null>({
    source: () => this.consulta.consultado(),
    computation: () => null,
  });
  protected readonly curso = computed(() => {
    const aberto = this.cursoAberto();
    const cursos = this.consulta.proposta()?.cursos ?? [];
    return cursos.find(({ curso }) => curso.ofertaCursoId === aberto)?.curso ?? null;
  });
  /** A lista de um curso veio diferente dos totais, que foram pedidos de novo. */
  protected readonly listaMudou = linkedSignal({
    source: () => this.consulta.consultado(),
    computation: () => false,
  });
  protected readonly formulario = novoFormulario();
  private readonly numeroDigitado = toSignal(this.formulario.controls.numero.valueChanges, {
    initialValue: null,
  });
  /**
   * Basta a primeira leitura: uma releitura que falha não tira o formulário nem a recusa do número.
   * A que nega o acesso tira.
   */
  protected readonly consultavel = computed(() => {
    const situacao = this.consulta.lista.situacao();
    const negada = situacao === 'acesso-negado' || situacao === 'nao-encontrada';
    return !negada && this.consulta.inicial() !== null;
  });
  protected readonly numeroInvalido = signal(false);
  /** A recusa é do número consultado: não marca outro que a pessoa já esteja digitando. */
  protected readonly recusasDoNumero = computed(() =>
    this.numeroDigitado() === this.consulta.consultado() ? this.consulta.recusas().numero : [],
  );
  protected readonly numeroComErro = computed(
    () => this.numeroInvalido() || this.recusasDoNumero().length > 0,
  );
  /** Fica na tela antes da resposta, para o leitor de tela anunciar quando ela chega. */
  protected readonly anuncio = computed(() => {
    // Vazio durante a leitura, para uma nova consulta do mesmo número ser anunciada.
    const pronta = !this.consulta.carregando() && this.consulta.leitura.situacao() === 'lida';
    const lida = pronta ? this.consulta.proposta() : null;
    return lida
      ? `Totais da ${lida.numero}ª chamada: convocados ${lida.totalDeConvocados}, cursos ${lida.cursos.length}.`
      : '';
  });

  constructor() {
    this.preencherComONumeroSugerido();
    this.fecharAConfirmacaoSemAcesso();
    let anterior: string | null = null;
    effect(() => {
      const atual = this.chaveDaPagina();
      if (anterior !== null && atual !== anterior) this.numeroInvalido.set(false);
      anterior = atual;
    });
    effect(() => {
      this.consulta.recusas();
      if (untracked(() => this.recusasDoNumero().length > 0)) this.focarONumero();
    });
  }

  protected abrirOuFechar(ofertaCursoId: string): void {
    this.cursoAberto.update((aberto) => (aberto === ofertaCursoId ? null : ofertaCursoId));
  }

  /** O foco volta ao botão do curso que estava aberto. */
  protected fecharALista(): void {
    const seletor = `#ing-conferir-${this.cursoAberto()}`;
    this.cursoAberto.set(null);
    afterNextRender(
      () => this.elemento.nativeElement.querySelector<HTMLElement>(seletor)?.focus(),
      { injector: this.injector },
    );
  }

  protected abrirAPublicada(chamada: ChamadaPublicadaDto): void {
    if (!this.permissoes.temAlguma(PERMISSAO.ingresso.chamadasConsultar)) {
      this.publicadaSemAbrir.set(chamada.numero);
      this.focarOTitulo();
      return;
    }
    this.avisosDaPublicacao.guardar(chamada);
    void this.router.navigate(['..', chamada.id], { relativeTo: this.rota });
  }

  /** A lista que mudou e o número usado pedem leitura nova antes de outra tentativa. */
  protected atualizarDepoisDaRecusa(codigos: readonly string[]): void {
    if (this.acessosQueFaltam().length === 0) this.relerDepoisDaRecusa(codigos);
    afterNextRender(() => this.focarDepoisDaRecusa(), { injector: this.injector });
  }

  private relerDepoisDaRecusa(codigos: readonly string[]): void {
    if (codigos.some((codigo) => codigo.endsWith('proposta_mudou'))) this.relerOsTotais();
    const numero = this.consulta.consultado();
    // A leitura dos totais recusa o número usado junto do campo e relê as chamadas.
    if (numero !== null && codigos.some((codigo) => codigo.endsWith('numero_ja_usado'))) {
      this.consulta.consultar(numero);
    }
  }

  protected relerOsTotais(): void {
    const numero = this.consulta.consultado();
    if (numero === null) return;
    this.listaMudou.set(true);
    this.consulta.consultar(numero);
  }

  protected consultar(): void {
    const { numero } = this.formulario.getRawValue();
    const valido = this.formulario.valid && numero !== null;
    this.numeroInvalido.set(!valido);
    if (valido) this.consulta.consultar(numero);
    else this.focarONumero();
  }

  private preencherComONumeroSugerido(): void {
    effect(() => {
      const sugerido = this.consulta.inicial();
      untracked(() => this.formulario.controls.numero.setValue(sugerido));
    });
  }

  private fecharAConfirmacaoSemAcesso(): void {
    effect(() => {
      if (this.confirmacaoNaTela() || this.publicacao.aConfirmar() === null) return;
      untracked(() => {
        this.publicacao.aConfirmar.set(null);
        this.focarOTitulo();
      });
    });
  }

  private focarONumero(): void {
    afterNextRender(() => this.campo()?.nativeElement.focus(), { injector: this.injector });
  }

  private focarOTitulo(): void {
    afterNextRender(() => this.titulo()?.focus(), { injector: this.injector });
  }

  private focarDepoisDaRecusa(): void {
    const documento = this.elemento.nativeElement.ownerDocument;
    const ativo = documento.activeElement;
    if (ativo?.closest('dialog:not([open])') || ativo === documento.body) {
      (this.campo()?.nativeElement ?? this.titulo())?.focus();
    }
  }
}
