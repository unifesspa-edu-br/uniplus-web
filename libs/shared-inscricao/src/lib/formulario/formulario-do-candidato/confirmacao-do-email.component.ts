import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { AfterViewChecked, OnChanges, SimpleChanges } from '@angular/core';
import type { ConfirmacaoDoEmailDto } from '@uniplus/shared-data/selecao';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

@Component({
  selector: 'insc-confirmacao-do-email',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmacao-do-email.component.html',
})
export class ConfirmacaoDoEmailComponent implements OnChanges, AfterViewChecked {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private focoAposConfirmacao: Element | null = null;
  readonly id = input.required<string>();
  readonly resposta = input<ConfirmacaoDoEmailDto | null>(null);
  readonly confirmado = input(false);
  readonly enderecoDoPedidoCorresponde = input(true);
  readonly segundosParaVencer = input(0);
  readonly segundosParaNovoCodigo = input(0);
  readonly anuncio = input('');
  readonly recusasDoPedido = input<readonly string[]>([]);
  readonly recusasDaConfirmacao = input<readonly string[]>([]);
  readonly motivoParaNaoPedir = input('');
  readonly motivoParaNaoConfirmar = input('');
  readonly manual = input<{
    readonly titulo: string;
    readonly blocos: readonly {
      readonly subtitulo?: string;
      readonly paragrafos: readonly string[];
      readonly lista?: { readonly numerada: boolean; readonly itens: readonly string[] };
    }[];
  } | null>(null);
  readonly pedirCodigo = output<void>();
  readonly confirmar = output<string>();

  protected readonly codigo = signal('');
  protected readonly anuncioDaConfirmacao = signal('');
  protected readonly manualAberto = signal(false);
  protected readonly motivoDoPedido = computed(
    () =>
      this.motivoParaNaoPedir() ||
      (this.segundosParaNovoCodigo() > 0
        ? `Aguarde ${this.formatarTempo(this.segundosParaNovoCodigo())} para pedir outro código.`
        : ''),
  );

  ngOnChanges(alteracoes: SimpleChanges): void {
    const alteracao = alteracoes['confirmado'];
    if (!alteracao) return;
    this.anuncioDaConfirmacao.set('');
    if (!alteracao.currentValue) return;
    const elemento = this.elemento.nativeElement;
    const ativo = this.elemento.nativeElement.ownerDocument.activeElement;
    this.focoAposConfirmacao =
      ativo && elemento.contains(ativo) && ativo.matches('[data-confirmacao-codigo]')
        ? ativo
        : null;
    if (!this.focoAposConfirmacao) this.anuncioDaConfirmacao.set('Endereço confirmado.');
  }

  ngAfterViewChecked(): void {
    if (!this.focoAposConfirmacao) return;
    const elemento = this.elemento.nativeElement;
    const ativo = elemento.ownerDocument.activeElement;
    if (ativo === this.focoAposConfirmacao || ativo === elemento.ownerDocument.body) {
      elemento.querySelector<HTMLElement>('[data-situacao]')?.focus();
    }
    this.focoAposConfirmacao = null;
  }

  protected formatarTempo(segundos: number): string {
    const minutos = Math.floor(segundos / 60);
    const restantes = segundos % 60;
    return [minutos > 0 ? `${minutos} min` : '', restantes > 0 ? `${restantes} s` : '']
      .filter(Boolean)
      .join(' ');
  }

  protected digitar(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const codigo = campo.value.replace(/[\s-]/g, '');
    campo.value = codigo;
    this.codigo.set(codigo);
  }

  protected solicitarCodigo(): void {
    if (!this.motivoDoPedido()) this.pedirCodigo.emit();
  }

  protected confirmarCodigo(evento?: Event): void {
    evento?.preventDefault();
    if (!this.motivoParaNaoConfirmar()) this.confirmar.emit(this.codigo());
  }
}
