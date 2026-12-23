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
import { RouterLink } from '@angular/router';
import {
  AlertComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  RecusaDoCampoComponent,
  EstadoDaLeituraComponent,
} from '@uniplus/shared-ui/components';
import { consultarProposta } from './consulta-da-proposta';
import { acharFaseDasChamadas } from './fase-das-chamadas';
import { TotaisDaPropostaComponent } from './totais-da-proposta.component';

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
    EmptyStateComponent,
    EstadoDaLeituraComponent,
    PageHeaderComponent,
    RecusaDoCampoComponent,
    TotaisDaPropostaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publicar-chamada.page.html',
})
export class PublicarChamadaPage {
  readonly processoId = input.required<string>();
  readonly faseChave = input.required<string>();

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly titulo = () => this.elemento.nativeElement.querySelector('h1');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campoDoNumero');

  protected readonly fase = acharFaseDasChamadas({
    processoId: this.processoId,
    faseChave: this.faseChave,
    destino: this.titulo,
  });
  protected readonly consulta = consultarProposta({
    endereco: this.fase.endereco,
    destino: this.titulo,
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
    effect(() => {
      this.consulta.recusas();
      if (untracked(() => this.recusasDoNumero().length > 0)) this.focarONumero();
    });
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

  private focarONumero(): void {
    afterNextRender(() => this.campo()?.nativeElement.focus(), { injector: this.injector });
  }
}
