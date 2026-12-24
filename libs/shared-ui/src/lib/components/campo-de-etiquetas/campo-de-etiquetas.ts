import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  forwardRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { AnunciadorAoLeitorDeTela } from '../aviso-ao-leitor-de-tela/anunciador-ao-leitor-de-tela';
import { RegiaoDeAvisoComponent } from '../aviso-ao-leitor-de-tela/regiao-de-aviso';
import { IndisponivelPeloMotivoDirective } from '../indisponivel-pelo-motivo/indisponivel-pelo-motivo.directive';
import { TagComponent } from '../tag/tag';
import {
  SEPARADOR,
  inseriuSeparador,
  linhasComoItens,
  separarItens,
  temVariasLinhas,
} from './separar-itens';
import { confirmaComposicao } from '../teclado/confirma-composicao';

let campoDeEtiquetasIdSeed = 0;

/**
 * Campo para uma lista de textos curtos. O valor do formulário é a lista dos itens aceitos; o que
 * foi digitado e não entrou nela continua no campo, e a recusa deixa o controle inválido.
 */
@Component({
  selector: 'ui-campo-de-etiquetas',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, RegiaoDeAvisoComponent, TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'aoSairDoFoco($event)' },
  template: `
    <div class="field campo-de-etiquetas" [class.is-error]="temErro()">
      <label class="field__label" [id]="rotuloId" [for]="campoId">{{ fieldLabel() }}</label>
      <!-- Sem maxlength: o navegador cortaria o texto colado sem avisar. -->
      <input
        #campo
        class="input"
        type="text"
        autocomplete="off"
        [id]="campoId"
        [disabled]="disabled()"
        [attr.aria-invalid]="temErro() ? 'true' : null"
        [attr.aria-describedby]="descricoes()"
        (paste)="aoColar($event)"
        (drop)="aoSoltar($event)"
        (input)="aoDigitar($event)"
        (keydown)="aoTeclar($event)"
      />
      @if (hint()) {
        <p class="field__hint" [id]="dicaId">{{ hint() }}</p>
      }
      <div class="field__live" aria-live="polite" [id]="recusaId">
        @for (recusa of recusas(); track $index) {
          <p class="field__error">{{ recusa }}</p>
        }
        @if (errorMessage()) {
          <p class="field__error">{{ errorMessage() }}</p>
        }
      </div>
      @if (disabled() && itens().length > 0) {
        <p class="field__hint" [id]="motivoId">{{ motivoDaIndisponibilidade() }}</p>
      }
      @if (itens().length > 0) {
        <ul class="campo-de-etiquetas__lista" [attr.aria-labelledby]="rotuloId">
          @for (item of itens(); track item) {
            <li class="campo-de-etiquetas__item">
              <ui-tag>
                <span class="campo-de-etiquetas__texto">{{ item }}</span>
                <button
                  #retirada
                  type="button"
                  class="btn btn--tertiary btn--icon-only btn--circle"
                  [uiIndisponivelPeloMotivo]="disabled() ? motivoId : null"
                  (click)="retirar($index)"
                >
                  <svg class="btn__icon" aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" />
                  </svg>
                  <span class="sr-only">Retirar {{ item }}</span>
                </button>
              </ui-tag>
            </li>
          }
        </ul>
      }
    </div>
    <ui-regiao-de-aviso [aviso]="aviso()" />
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CampoDeEtiquetasComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => CampoDeEtiquetasComponent),
      multi: true,
    },
  ],
})
export class CampoDeEtiquetasComponent implements ControlValueAccessor, Validator {
  readonly fieldLabel = input.required<string>();
  readonly maximoPorItem = input.required<number>();
  readonly hint = input<string>('Tecle Enter ou «;» para incluir cada item.');
  /** Erro que vem de quem usa o campo, como a recusa da API sobre a lista. */
  readonly errorMessage = input<string>('');
  /**
   * O que está escrito no campo e ainda não é item. Quem usa o campo pode guardá-lo e devolvê-lo,
   * para que o texto não se perca quando o campo sai da tela.
   */
  readonly textoPendente = model('');

  /** Por que os itens não podem ser retirados enquanto o campo está desabilitado. */
  readonly motivoDaIndisponibilidade = input<string>(
    'Os itens não podem ser retirados enquanto o campo está indisponível.',
  );

  private readonly hospedeiro = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');
  private readonly botoesDeRetirada = viewChildren<ElementRef<HTMLButtonElement>>('retirada');
  private readonly anunciador = new AnunciadorAoLeitorDeTela();
  private colado = '';
  private ligado = false;

  protected readonly aviso = this.anunciador.aviso;
  protected readonly itens = signal<readonly string[]>([]);
  protected readonly recusas = signal<readonly string[]>([]);
  protected readonly disabled = signal(false);
  protected readonly campoId = `ui-campo-de-etiquetas-${++campoDeEtiquetasIdSeed}`;
  protected readonly rotuloId = `${this.campoId}-rotulo`;
  protected readonly dicaId = `${this.campoId}-dica`;
  protected readonly recusaId = `${this.campoId}-recusa`;
  protected readonly motivoId = `${this.campoId}-motivo`;

  private onChange: (itens: readonly string[]) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private onValidatorChange: () => void = () => undefined;

  constructor() {
    effect(() => {
      const pendente = this.textoPendente();
      if (this.campo()) untracked(() => this.repor(pendente));
    });
  }

  writeValue(itens: readonly string[] | null | undefined): void {
    this.itens.set(itens ?? []);
    this.recusas.set([]);
    // A primeira escrita liga o campo ao formulário, e o texto devolvido a ele fica.
    if (this.ligado) this.esquecerTexto();
    this.ligado = true;
  }

  registerOnChange(fn: (itens: readonly string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  validate(): ValidationErrors | null {
    return this.recusas().length > 0 ? { itensRecusados: true } : null;
  }

  protected temErro(): boolean {
    return this.recusas().length > 0 || this.errorMessage() !== '';
  }

  protected descricoes(): string | null {
    return idsDeDescricao(this.hint() ? this.dicaId : null, this.temErro() ? this.recusaId : null);
  }

  protected aoColar(evento: ClipboardEvent): void {
    const { selectionStart, selectionEnd } = evento.target as HTMLInputElement;
    this.receber(evento, evento.clipboardData, [selectionStart, selectionEnd]);
  }

  /** O ponto em que o texto é solto não é o do cursor: as linhas entram no fim. */
  protected aoSoltar(evento: DragEvent): void {
    this.receber(evento, evento.dataTransfer, [null, null]);
  }

  protected aoDigitar(evento: Event): void {
    if (inseriuSeparador(evento as InputEvent, this.colado)) return this.separar();
    if (this.textoNoCampo().trim() === '') this.definirRecusas([]);
    this.textoPendente.set(this.textoNoCampo());
  }

  protected aoTeclar(evento: KeyboardEvent): void {
    if (evento.key !== 'Enter' || confirmaComposicao(evento)) return;
    evento.preventDefault();
    this.separar();
  }

  protected aoSairDoFoco(evento: FocusEvent): void {
    // Os botões de retirada fazem parte do campo. E o navegador tira o foco do campo que acaba de
    // ser desabilitado, quando o valor já não pode mudar.
    if (this.hospedeiro.contains(evento.relatedTarget as Node | null) || this.disabled()) return;
    this.separar();
    this.onTouched();
  }

  protected retirar(indice: number): void {
    // O botão indisponível continua clicável, e o campo desabilitado não pode mudar a lista.
    if (this.disabled()) return;
    const item = this.itens()[indice];
    this.focarVizinho(indice);
    this.itens.update((itens) => itens.filter((outro) => outro !== item));
    this.anunciador.dizer(`Retirado: ${item}.`);
    this.onChange(this.itens());
    this.conferirRecusas();
  }

  private separar(): void {
    const texto = this.textoNoCampo();
    const { aceitos, recusados, recusas } = separarItens(texto, this.itens(), this.maximoPorItem());
    this.escrever(recusados.join(`${SEPARADOR} `));
    this.textoPendente.set(this.textoNoCampo());
    this.incluir(aceitos);
    this.definirRecusas(recusas);
  }

  /**
   * O campo de uma linha descarta as quebras de linha e juntaria os itens sem avisar. Com mais de
   * uma linha, é o componente que põe o texto no campo, cada linha como um item.
   */
  private receber(
    evento: Event,
    dados: DataTransfer | null,
    [inicio, fim]: readonly (number | null)[],
  ): void {
    this.colado = dados?.getData('text') ?? '';
    const campo = this.campo()?.nativeElement;
    if (!campo || !temVariasLinhas(this.colado)) return;
    evento.preventDefault();
    const [de, ate] = [inicio ?? campo.value.length, fim ?? campo.value.length];
    const antes = inicio === null && campo.value ? SEPARADOR : '';
    campo.setRangeText(antes + linhasComoItens(this.colado), de, ate, 'end');
    this.separar();
  }

  private incluir(novos: readonly string[]): void {
    if (novos.length === 0) return;
    this.itens.update((itens) => [...itens, ...novos]);
    this.anunciador.dizer(`Incluído: ${novos.join(', ')}.`);
    this.onChange(this.itens());
  }

  private esquecerTexto(): void {
    this.escrever('');
    this.textoPendente.set('');
  }

  /** O texto devolvido por quem usa o campo volta a ele, com as recusas que tinha. */
  private repor(pendente: string): void {
    if (pendente === this.textoNoCampo()) return;
    this.escrever(pendente);
    this.definirRecusas(this.recusasDe(pendente));
  }

  private recusasDe(texto: string): readonly string[] {
    return separarItens(texto, this.itens(), this.maximoPorItem()).recusas;
  }

  /** A retirada pode desfazer o motivo de uma recusa; o texto continua no campo. */
  private conferirRecusas(): void {
    if (this.recusas().length === 0) return;
    this.definirRecusas(this.recusasDe(this.textoNoCampo()));
  }

  private definirRecusas(recusas: readonly string[]): void {
    const estavaRecusado = this.recusas().length > 0;
    this.recusas.set(recusas);
    if (estavaRecusado !== recusas.length > 0) this.onValidatorChange();
  }

  /** Antes de o item sair da tela: o botão focado que some levaria o foco para fora do campo. */
  private focarVizinho(indice: number): void {
    const botoes = this.botoesDeRetirada();
    const destino = botoes[indice + 1] ?? botoes[indice - 1] ?? this.campo();
    destino?.nativeElement.focus();
  }

  private textoNoCampo(): string {
    return this.campo()?.nativeElement.value ?? '';
  }

  // Escreve direto no elemento: um vínculo de `[value]` não repõe o texto quando o valor novo é
  // igual ao da última renderização.
  private escrever(texto: string): void {
    const campo = this.campo();
    if (campo) campo.nativeElement.value = texto;
  }
}
