import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
} from '@angular/core';

import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { comPreposicao } from './documento-na-lista';
import type { OQueSeEnvia } from './envio-de-documentos';

/**
 * A retirada de uma pessoa da lista, como a da composição familiar. Quem tem documento anexado só sai
 * depois da confirmação, que diz quantos deixam de ser enviados; sem documento, sai na hora.
 */
@Component({
  selector: 'insc-remocao-da-ocorrencia',
  standalone: true,
  imports: [ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: grid;
      justify-self: start;
    }
  `,
  template: `
    <button type="button" class="btn btn--tertiary btn--sm btn--quebrar-linha" (click)="pedir()">
      Remover {{ titulo() }}
    </button>
    @if (documentosAnexados() > 0 && !saindo()) {
      <ui-confirm-dialog
        [heading]="'Remover ' + titulo() + '?'"
        [message]="aviso()"
        cancelLabel="Manter"
        confirmLabel="Remover"
        confirmVariant="danger"
        [(visible)]="perguntando"
        (confirmed)="sairDepoisDaPergunta()"
      />
    }
  `,
})
export class RemocaoDaOcorrenciaComponent {
  /** Como a lista chama a pessoa. */
  readonly titulo = input.required<string>();
  readonly documentosAnexados = input.required<number>();
  readonly oQueSeEnvia = input.required<OQueSeEnvia>();
  /** Para onde vai o foco quando o botão sai da tela junto com a pessoa. */
  readonly destinoDoFoco = input.required<HTMLElement>();
  readonly confirmada = output<void>();

  protected readonly perguntando = signal(false);
  protected readonly saindo = signal(false);
  private readonly injector = inject(Injector);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly aviso = computed(() =>
    avisoDaRemocao(this.documentosAnexados(), this.titulo(), this.oQueSeEnvia()),
  );

  protected pedir(): void {
    if (this.documentosAnexados() > 0) {
      this.perguntando.set(true);
      return;
    }
    // Com o foco em outro lugar, a saída do botão não o perde.
    if (this.elemento.nativeElement.contains(document.activeElement)) this.destinoDoFoco().focus();
    this.confirmada.emit();
  }

  /** Ao fechar, o diálogo devolveria o foco ao botão, que vai sair: ele é tirado da tela antes. */
  protected sairDepoisDaPergunta(): void {
    this.saindo.set(true);
    afterNextRender(
      () => {
        // O Firefox foca uma legenda sem antes recalcular a página, que ainda a trata como bloqueada
        // pelo diálogo que acabou de sair: o foco se perde. Ler a posição obriga o recálculo.
        this.destinoDoFoco().getBoundingClientRect();
        this.destinoDoFoco().focus();
        this.confirmada.emit();
      },
      { injector: this.injector },
    );
  }
}

function avisoDaRemocao(total: number, titulo: string, oQueSeEnvia: OQueSeEnvia): string {
  const [documentos, deixam] =
    total === 1
      ? ['documento já anexado', 'deixa de ser enviado']
      : ['documentos já anexados', 'deixam de ser enviados'];
  return (
    `${total} ${documentos} ${comPreposicao([titulo])} ${deixam} com ${oQueSeEnvia}. ` +
    'Se você incluir a pessoa de novo, terá de anexar os arquivos outra vez.'
  );
}
