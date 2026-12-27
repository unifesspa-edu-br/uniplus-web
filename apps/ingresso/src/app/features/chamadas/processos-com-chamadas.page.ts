import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import { RouterLink } from '@angular/router';
import {
  SELECAO_BASE_PATH,
  SituacaoDoProcessoSeletivoCodigo,
  processosSeletivosRequest,
} from '@uniplus/shared-data/selecao';
import type { ProcessoSeletivoResumoDto } from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  PageHeaderComponent,
  PagerComponent,
  EstadoDaLeituraComponent,
} from '@uniplus/shared-ui/components';
import { acompanharListaNaTela } from './lista-na-tela';

const TITULO_PADRAO = 'Chamadas';
const DESCRICAO_PADRAO = 'Escolha o processo para ver as chamadas.';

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
    <ui-page-header [heading]="titulo()" [description]="descricao()" />
    <ui-estado-da-leitura [leitura]="tela.leitura" naoEncontrada="Lista não encontrada." />
    @if (tela.exibida()) {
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
      @if (tela.temAnterior() || tela.temProxima()) {
        <ui-pager
          navigationLabel="Páginas de processos"
          [statusText]="publicados().length + ' processos nesta página'"
          [hasPrevious]="tela.temAnterior()"
          [hasNext]="tela.temProxima()"
          [isDisabled]="lista.carregando()"
          (previous)="lista.paginaAnterior()"
          (next)="lista.proximaPagina()"
        />
      }
    }
  `,
})
export class ProcessosComChamadasPage {
  readonly titulo = input(TITULO_PADRAO, {
    transform: (valor: string | undefined) => valor ?? TITULO_PADRAO,
  });
  readonly descricao = input(DESCRICAO_PADRAO, {
    transform: (valor: string | undefined) => valor ?? DESCRICAO_PADRAO,
  });
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly lista = new ListaPorCursor<ProcessoSeletivoResumoDto>({
    escopo: signal('processos'),
    pedido: (pagina) => processosSeletivosRequest(this.basePath, pagina),
  });
  protected readonly tela = acompanharListaNaTela(this.lista, () =>
    this.elemento.nativeElement.querySelector('h1'),
  );

  protected readonly publicados = computed(() =>
    this.lista
      .itens()
      .filter((processo) => processo.situacao.codigo !== SituacaoDoProcessoSeletivoCodigo.RASCUNHO),
  );
}
