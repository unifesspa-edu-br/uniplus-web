import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { ItemDeConferenciaDto } from '@uniplus/shared-data/selecao';

import { GravacaoDasMarcacoes } from './gravacao-das-marcacoes';
import { ListaDeConferenciaComponent } from './lista-de-conferencia.component';

/** A lista de conferência que grava o que a pessoa marca, com a repetição do que falhou. */
@Component({
  selector: 'sel-conferencia-com-gravacao',
  standalone: true,
  imports: [ListaDeConferenciaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sel-lista-de-conferencia
      [itens]="itens()"
      [respostas]="gravacao.respostasGravadas()"
      [porGravar]="gravacao.porGravar()"
      [gravacao]="gravacao.estados()"
      [erros]="erros()"
      [desativada]="desativada()"
      (marcou)="gravacao.marcar($event)"
    />
    @if (gravacao.temFalha() && !desativada()) {
      <div>
        <button type="button" class="btn btn--secondary" (click)="gravar()">
          Gravar o que falta
        </button>
      </div>
    }
    <p #situacao role="status" tabindex="-1">{{ aviso() }}</p>
  `,
  host: { class: 'form-grid form-grid--1col' },
})
export class ConferenciaComGravacaoComponent {
  readonly itens = input.required<readonly ItemDeConferenciaDto[]>();
  /** O problema de cada item fora da gravação, pela chave. */
  readonly erros = input<Readonly<Record<string, string>>>({});
  readonly desativada = input(false);
  protected readonly gravacao = inject(GravacaoDasMarcacoes);
  private readonly situacao = viewChild.required<ElementRef<HTMLElement>>('situacao');
  protected readonly aviso = signal('');

  /** O botão sai da tela durante o envio: o foco vai para a situação dele. */
  protected async gravar(): Promise<void> {
    this.aviso.set('Gravando as marcações.');
    this.situacao().nativeElement.focus();
    await this.gravacao.gravarPendentes();
    this.aviso.set(this.gravacao.pendente() ? '' : 'As marcações foram gravadas.');
  }
}
