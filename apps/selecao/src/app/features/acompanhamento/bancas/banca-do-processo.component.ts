import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import type { BancaDoProcesso } from './bancas-do-processo';
import { IntegrantesDaBancaComponent } from './integrantes-da-banca.component';
import { LeituraDaComposicao } from './leitura-da-composicao';

/**
 * Uma banca do processo: o nome, o recorte e, ao abrir, a composição. A composição só é pedida
 * à API na primeira abertura, para que o processo com várias bancas não faça todas as consultas
 * de uma vez.
 */
@Component({
  selector: 'sel-banca-do-processo',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IntegrantesDaBancaComponent,
    SpinnerComponent,
  ],
  providers: [LeituraDaComposicao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './banca-do-processo.component.html',
  styleUrl: './banca-do-processo.component.css',
})
export class BancaDoProcessoComponent {
  readonly banca = input.required<BancaDoProcesso>();
  /** Identificador único na página, para ligar o botão ao conteúdo que ele abre. */
  readonly idBase = input.required<string>();

  protected readonly composicao = inject(LeituraDaComposicao);
  protected readonly aberta = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.composicao.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: computed(() => this.composicao.situacao().estado === 'lendo'),
    recarregar: () => this.lerDeNovo(),
    destino: () => this.host.nativeElement.querySelector('button'),
    recusada: computed(() => {
      const estado = this.composicao.situacao().estado;
      return estado === 'nao-encontrada' || estado === 'acesso-negado';
    }),
  });

  protected alternar(): void {
    const abrir = !this.aberta();
    this.aberta.set(abrir);
    if (abrir && this.composicao.situacao().estado === 'fechada') {
      void this.composicao.ler(this.banca().local);
    }
  }

  protected lerDeNovo(): void {
    void this.composicao.ler(this.banca().local);
  }
}
