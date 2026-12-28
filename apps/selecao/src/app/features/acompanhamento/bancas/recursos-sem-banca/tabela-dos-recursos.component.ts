import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import type { LinhaDoRecurso } from './linha-do-recurso';
import { IndicacaoDaBancaDoRecursoComponent } from './indicacao-da-banca-do-recurso.component';

@Component({
  selector: 'sel-tabela-dos-recursos',
  standalone: true,
  imports: [DatePipe, IndisponivelPeloMotivoDirective, IndicacaoDaBancaDoRecursoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-dos-recursos.component.html',
})
export class TabelaDosRecursosComponent {
  protected readonly podeReceber = (banca: { podeReceber: boolean }): boolean => banca.podeReceber;
  readonly linhas = input.required<readonly LinhaDoRecurso[]>();
  readonly faseId = input.required<string>();
  /** `id` do texto que explica por que não se pode encaminhar agora; nulo quando se pode. */
  readonly idDoImpedimento = input.required<string | null>();
  readonly encaminhar = output<LinhaDoRecurso>();
  readonly indicar = output<{ linha: LinhaDoRecurso; bancaId: string }>();
  protected readonly escolhendo = signal<LinhaDoRecurso | null>(null);
  private botaoDaIndicacao: HTMLButtonElement | null = null;

  constructor() {
    effect(() => {
      this.linhas();
      untracked(() => this.escolhendo.set(null));
    });
  }

  protected pedir(linha: LinhaDoRecurso): void {
    if (this.idDoImpedimento() === null) this.encaminhar.emit(linha);
  }

  protected abrirIndicacao(linha: LinhaDoRecurso, botao: HTMLButtonElement): void {
    if (this.idDoImpedimento() !== null) return;
    this.botaoDaIndicacao = botao;
    this.escolhendo.set(this.escolhendo()?.id === linha.id ? null : linha);
  }

  protected cancelarIndicacao(): void {
    this.escolhendo.set(null);
    this.botaoDaIndicacao?.focus();
  }

  protected confirmarIndicacao(linha: LinhaDoRecurso, bancaId: string): void {
    this.indicar.emit({ linha, bancaId });
    this.escolhendo.set(null);
  }
}
