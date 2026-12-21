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
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { AlertComponent } from '../alert/alert';
import { DialogComponent } from '../dialog/dialog';
import { IndisponivelPeloMotivoDirective } from '../indisponivel-pelo-motivo/indisponivel-pelo-motivo.directive';
import { VersaoDoTextoComponent } from '../versao-do-texto/versao-do-texto.component';

export type EstadoDaJanelaDeAceite =
  | { readonly tipo: 'fechada' | 'carregando' }
  | { readonly tipo: 'indisponivel'; readonly aviso?: string }
  | {
      readonly tipo: 'apresentando';
      readonly versao: {
        readonly id: string;
        readonly numero: number;
        readonly texto: string;
        readonly resumo: string;
        readonly ato: string;
        readonly publicadaEm?: string | null;
      };
      readonly perfis: readonly string[];
      readonly enviando: boolean;
      readonly aviso?: string;
      readonly falha?: string;
    };

@Component({
  selector: 'ui-janela-de-aceite',
  standalone: true,
  imports: [
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    VersaoDoTextoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './janela-de-aceite.component.html',
  styles: `
    @media (max-height: 600px) {
      :host ::ng-deep .janela-de-aceite .uni-dialog__panel {
        overflow-y: auto;
        overflow-x: hidden;
      }
      :host ::ng-deep .janela-de-aceite .uni-dialog__body {
        overflow: visible;
        flex: none;
      }
      :host ::ng-deep .janela-de-aceite .uni-dialog__header,
      :host ::ng-deep .janela-de-aceite .uni-dialog__footer {
        flex-shrink: 0;
      }
    }
    .acoes-do-aceite {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--space-2);
      min-width: 0;
    }
    .acoes-do-aceite .btn {
      max-width: 100%;
      white-space: normal;
      text-align: center;
    }
  `,
})
export class JanelaDeAceiteComponent {
  readonly estado = input.required<EstadoDaJanelaDeAceite>();
  readonly aceitar = output<void>();
  readonly continuarSem = output<void>();
  readonly tentarNovamente = output<void>();
  protected readonly enviando = computed(() => {
    const estado = this.estado();
    return estado.tipo === 'apresentando' && estado.enviando;
  });
  protected readonly operacaoEmCurso = computed(() => {
    return this.enviando() ? 'Aguarde o registro do aceite do termo terminar.' : null;
  });
  protected readonly controle = new FormControl(false, { nonNullable: true });
  protected readonly tentou = signal(false);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly erro = viewChild('erro', { read: ElementRef<HTMLElement> });
  private versao: string | null = null;

  constructor() {
    effect(() => {
      const estado = this.estado();
      if (estado.tipo === 'apresentando' && estado.versao.id !== this.versao) {
        this.versao = estado.versao.id;
        this.controle.setValue(false);
        this.tentou.set(false);
      }
      if (estado.tipo === 'fechada') this.versao = null;
    });
    effect(() => {
      const erro = this.erro()?.nativeElement;
      if (erro) queueMicrotask(() => queueMicrotask(() => erro.focus()));
    });
  }

  protected confirmar(): void {
    if (this.enviando()) return;
    if (this.controle.value) return this.aceitar.emit();
    this.tentou.set(true);
    const caixa =
      this.elemento.nativeElement.querySelector<HTMLInputElement>('input[type="checkbox"]');
    caixa?.focus();
    afterNextRender(
      () => caixa?.closest('.ui-versao-do-texto__aceite')?.scrollIntoView?.({ block: 'end' }),
      { injector: this.injector },
    );
  }

  protected continuarSemEnvio(): void {
    if (this.enviando()) return;
    this.continuarSem.emit();
  }

  protected mudouVisibilidade(visivel: boolean): void {
    if (!visivel && this.estado().tipo !== 'fechada') this.continuarSem.emit();
  }
}
