import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AlertComponent } from '../alert/alert';
import { DialogComponent } from '../dialog/dialog';
import { IndisponivelPeloMotivoDirective } from '../indisponivel-pelo-motivo/indisponivel-pelo-motivo.directive';

let proximoAviso = 0;

const CONFIG_DO_SERVIDOR = 'assets/runtime-config.json';
const PRAZO_DA_CONFERENCIA_EM_MS = 10_000;
const MENSAGEM_CONFERINDO = 'Conferindo se o sistema responde.';
const MENSAGEM_SEM_RESPOSTA = 'O sistema não respondeu. Verifique sua conexão e tente de novo.';

function pedirRespostaDoServidor(documento: Document, sinal: AbortSignal): Promise<boolean> {
  const endereco = new URL(CONFIG_DO_SERVIDOR, documento.baseURI).toString();
  return fetch(endereco, { cache: 'no-store', signal: sinal }).then(
    (resposta) => resposta.ok,
    () => false,
  );
}

/**
 * O aviso de que um pedaço do aplicativo não pôde ser baixado. Só apresenta: quem o usa decide o que
 * fazer ao recarregar e ao seguir sem ele. Fechar pelo botão ou por Esc é seguir sem ele.
 *
 * Antes de emitir `recarregar`, confere se o servidor responde; sem resposta, fica aberto e avisa.
 * Sem `rotuloDeContinuar`, não há como seguir sem recarregar e a saída é só o botão do rodapé.
 */
@Component({
  selector: 'ui-aviso-de-falha-ao-carregar',
  imports: [AlertComponent, DialogComponent, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      #dialogo
      [visible]="aberto()"
      [heading]="titulo()"
      [describedBy]="idDoTexto"
      [operacaoEmCurso]="operacaoEmCurso()"
      [saidaSoPeloRodape]="rotuloDeContinuar() === null"
      (visibleChange)="mudouVisibilidade($event)"
    >
      <p [id]="idDoTexto">{{ texto() }}</p>
      @if (falhouAConferencia()) {
        <ui-alert variant="danger">{{ mensagemSemResposta }}</ui-alert>
      }
      <div uiDialogFooter class="acoes-do-aviso">
        <button
          #recarregar
          type="button"
          class="btn btn--quebrar-linha"
          [uiIndisponivelPeloMotivo]="conferindo() ? dialogo.idDaOperacao : null"
          [attr.aria-busy]="conferindo() || null"
          (click)="solicitarRecarga()"
        >
          Recarregar
        </button>
        @if (rotuloDeContinuar(); as rotulo) {
          <button
            type="button"
            class="btn btn--secondary btn--quebrar-linha"
            [uiIndisponivelPeloMotivo]="conferindo() ? dialogo.idDaOperacao : null"
            (click)="solicitarContinuar()"
          >
            {{ rotulo }}
          </button>
        }
      </div>
    </ui-dialog>
  `,
  styles: `
    .acoes-do-aviso {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--space-2);
      min-width: 0;
    }
  `,
})
export class AvisoDeFalhaAoCarregarComponent {
  readonly aberto = input.required<boolean>();
  readonly titulo = input.required<string>();
  readonly texto = input.required<string>();
  readonly rotuloDeContinuar = input<string | null>(null);
  readonly continuar = output<void>();
  readonly recarregar = output<void>();

  protected readonly idDoTexto = `ui-aviso-de-falha-ao-carregar-${++proximoAviso}`;
  protected readonly mensagemSemResposta = MENSAGEM_SEM_RESPOSTA;
  protected readonly conferindo = signal(false);
  protected readonly falhouAConferencia = signal(false);
  protected readonly operacaoEmCurso = computed(() =>
    this.conferindo() ? MENSAGEM_CONFERINDO : null,
  );
  private readonly documento = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly botaoRecarregar = viewChild<ElementRef<HTMLButtonElement>>('recarregar');
  private tentativa = 0;
  private cancelarConferencia: (() => void) | null = null;
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.reiniciarAoFechar();
    this.focarRecarregarSemContinuar();
  }

  private reiniciarAoFechar(): void {
    effect(() => {
      if (this.aberto()) return;
      this.tentativa++;
      this.cancelarConferencia?.();
      this.cancelarConferencia = null;
      this.encerrarPrazo();
      this.conferindo.set(false);
      this.falhouAConferencia.set(false);
    });
  }

  private focarRecarregarSemContinuar(): void {
    effect(() => {
      if (!this.aberto() || this.rotuloDeContinuar() !== null) return;
      afterNextRender(() => this.botaoRecarregar()?.nativeElement.focus(), {
        injector: this.injector,
      });
    });
  }

  protected solicitarContinuar(): void {
    if (this.conferindo()) return;
    this.continuar.emit();
  }

  protected solicitarRecarga(): void {
    if (this.conferindo()) return;
    this.falhouAConferencia.set(false);
    this.conferindo.set(true);
    const tentativa = ++this.tentativa;
    void this.conferirServidor().then((respondeu) =>
      this.concluirConferencia(tentativa, respondeu),
    );
  }

  private async conferirServidor(): Promise<boolean> {
    const controle = new AbortController();
    this.cancelarConferencia = () => controle.abort();
    const respondeu = await Promise.race([
      pedirRespostaDoServidor(this.documento, controle.signal),
      this.agendarExpiracao(controle),
    ]);
    this.encerrarPrazo();
    return respondeu;
  }

  private agendarExpiracao(controle: AbortController): Promise<boolean> {
    return new Promise((resolver) => {
      this.temporizador = setTimeout(() => {
        controle.abort();
        resolver(false);
      }, PRAZO_DA_CONFERENCIA_EM_MS);
    });
  }

  private encerrarPrazo(): void {
    if (this.temporizador !== null) clearTimeout(this.temporizador);
    this.temporizador = null;
  }

  private concluirConferencia(tentativa: number, respondeu: boolean): void {
    if (tentativa !== this.tentativa) return;
    this.cancelarConferencia = null;
    this.conferindo.set(false);
    if (!respondeu) {
      this.falhouAConferencia.set(true);
      return;
    }
    if (this.aberto()) this.recarregar.emit();
  }

  protected mudouVisibilidade(visivel: boolean): void {
    if (!visivel && this.aberto()) this.continuar.emit();
  }
}
