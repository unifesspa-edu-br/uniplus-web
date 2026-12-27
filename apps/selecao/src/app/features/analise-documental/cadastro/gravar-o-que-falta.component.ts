import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';

import { GravacaoDoRascunho } from './gravacao-do-rascunho';

const GRAVANDO = 'Gravando o que falta.';
const GRAVADO = 'O que faltava foi gravado.';

interface AndamentoDaGravacao {
  readonly pendente: boolean;
  readonly falhou: boolean;
  /** Quantas mudanças ficaram sem item no cadastro: deixam de faltar sem ter sido gravadas. */
  readonly semItem: number;
}

/** A repetição do que não foi gravado, com a situação dela para o leitor de tela. */
@Component({
  selector: 'sel-gravar-o-que-falta',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (gravacao.temFalha() && !desativada()) {
      <div>
        <button type="button" class="btn btn--secondary" (click)="gravar()">
          Gravar o que falta
        </button>
      </div>
    }
    <p #situacao role="status" tabindex="-1">{{ aviso() }}</p>
  `,
})
export class GravarOQueFaltaComponent {
  readonly desativada = input(false);
  protected readonly gravacao = inject(GravacaoDoRascunho);
  private readonly situacao = viewChild.required<ElementRef<HTMLElement>>('situacao');
  /** Acompanha o que a pessoa mandou gravar até o desfecho, mesmo que o envio tenha de esperar. */
  protected readonly aviso = linkedSignal<AndamentoDaGravacao, string>({
    source: () => ({
      pendente: this.gravacao.pendente(),
      falhou: this.gravacao.temFalha(),
      semItem: this.gravacao.quantosSemItem(),
    }),
    computation: ({ pendente, falhou, semItem }, anterior) => {
      if (anterior?.value !== GRAVANDO) return anterior?.value ?? '';
      if (falhou || semItem !== anterior.source.semItem) return '';
      return pendente ? GRAVANDO : GRAVADO;
    },
  });

  /** O botão sai da tela durante o envio: o foco vai para a situação dele. */
  protected gravar(): void {
    this.gravacao.gravarPendentes();
    this.aviso.set(GRAVANDO);
    this.situacao().nativeElement.focus();
  }
}
