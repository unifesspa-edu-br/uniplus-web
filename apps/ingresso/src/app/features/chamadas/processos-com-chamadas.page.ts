import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SELECAO_BASE_PATH, processosSeletivosRequest } from '@uniplus/shared-data/selecao';
import type { ProcessoSeletivoResumoDto } from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  PageHeaderComponent,
  PagerComponent,
} from '@uniplus/shared-ui/components';
import { EstadoDaLeituraComponent } from './estado-da-leitura.component';
import { LeituraPorCursor } from './leitura-por-cursor';

/** Escolha do processo cujas chamadas se quer ver. Rascunho não tem chamada. */
@Component({
  selector: 'ing-processos-com-chamadas',
  standalone: true,
  imports: [
    RouterLink,
    EmptyStateComponent,
    EstadoDaLeituraComponent,
    PageHeaderComponent,
    PagerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Chamadas" description="Escolha o processo para ver as chamadas." />
    <ing-estado-da-leitura [leitura]="lista.leitura" naoEncontrada="Lista não encontrada." />
    @if (lista.lida()) {
      @if (lista.recomecou()) {
        <p role="status">A lista mudou e voltou ao começo.</p>
      }
      @if (publicados().length === 0) {
        <ui-empty-state heading="Nenhum processo publicado nesta página" />
      } @else {
        <ul>
          @for (processo of publicados(); track processo.id) {
            <li>
              <a [routerLink]="[processo.id]">{{ processo.nome }}</a>
              — {{ processo.situacao.rotulo }}
            </li>
          }
        </ul>
      }
      @if (lista.temAnterior() || lista.temProxima()) {
        <ui-pager
          navigationLabel="Páginas de processos"
          [statusText]="publicados().length + ' processos nesta página'"
          [hasPrevious]="lista.temAnterior()"
          [hasNext]="lista.temProxima()"
          [isDisabled]="lista.carregando()"
          (previous)="lista.voltar()"
          (next)="lista.avancar()"
        />
      }
    }
  `,
})
export class ProcessosComChamadasPage {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly lista = new LeituraPorCursor<ProcessoSeletivoResumoDto>({
    chave: computed(() => 'processos'),
    pedido: (pagina) => processosSeletivosRequest(this.basePath, pagina),
    destino: () => this.elemento.nativeElement.querySelector('h1'),
  });

  protected readonly publicados = computed(() =>
    this.lista.itens().filter((processo) => processo.situacao.codigo !== 'RASCUNHO'),
  );
}
