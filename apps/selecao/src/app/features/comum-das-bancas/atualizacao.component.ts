import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

export type ResultadoDaAtualizacao = 'mudou' | 'igual' | 'falhou' | 'retirado';

@Component({
  selector: 'sel-atualizacao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn btn--secondary"
      [attr.aria-disabled]="emAndamento() || null"
      [attr.aria-describedby]="emAndamento() ? idDoAndamento : null"
      (click)="atualizar()"
    >
      {{ rotulo() }}
    </button>
    @if (emAndamento()) {
      <p [id]="idDoAndamento">Aguarde a atualização.</p>
    }
    <p role="status">{{ aviso() }}</p>
  `,
})
export class AtualizacaoComponent {
  readonly rotulo = input.required<string>();
  readonly acao = input.required<() => Promise<ResultadoDaAtualizacao>>();
  readonly textos =
    input.required<Readonly<Record<Exclude<ResultadoDaAtualizacao, 'retirado'>, string>>>();
  protected readonly emAndamento = signal(false);
  protected readonly aviso = signal('');
  protected readonly idDoAndamento = `atualizacao-em-andamento-${++sequencia}`;

  protected async atualizar(): Promise<void> {
    if (this.emAndamento()) return;
    this.emAndamento.set(true);
    this.aviso.set('');
    let resultado: ResultadoDaAtualizacao;
    try {
      resultado = await this.acao()();
    } catch {
      resultado = 'falhou';
    } finally {
      this.emAndamento.set(false);
    }
    this.aviso.set(resultado === 'retirado' ? '' : this.textos()[resultado]);
  }
}

let sequencia = 0;
