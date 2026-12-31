import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  ConferenciaDaGravacaoComponent,
  IndicadorDaLeituraDirective,
  type LeituraAcompanhada,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

/** O que a página mostra enquanto lê a inscrição, ao abrir ou depois de um conflito. */
@Component({
  selector: 'ptl-espera-da-inscricao',
  standalone: true,
  imports: [ConferenciaDaGravacaoComponent, IndicadorDaLeituraDirective, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (carregando()) {
      <div class="espera" [uiIndicadorDaLeitura]="leitura()" aria-busy="true">
        <ui-spinner spinnerSize="md" [decorativo]="true" /> Carregando a inscrição...
      </div>
    }
    <ui-conferencia-da-gravacao
      [conferindo]="carregando() && depoisDeConflito()"
      [destino]="tituloDaPagina"
      (conferirDeNovo)="conferirDeNovo.emit()"
    />
  `,
  styles: `
    :host {
      display: contents;
    }

    .espera {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-6);
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
  `,
})
export class EsperaDaInscricaoComponent {
  readonly carregando = input.required<boolean>();
  /** A leitura troca o que a pessoa tinha na tela, e o que ela preencheu volta com a resposta. */
  readonly depoisDeConflito = input.required<boolean>();
  readonly leitura = input.required<LeituraAcompanhada>();
  readonly conferirDeNovo = output<void>();

  protected readonly tituloDaPagina = () => document.querySelector<HTMLElement>('h1');
}
