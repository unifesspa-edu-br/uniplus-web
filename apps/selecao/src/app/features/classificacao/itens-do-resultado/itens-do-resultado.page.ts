import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  produtosPrevistosRequest,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  EstadoDaLeituraComponent,
  PageHeaderComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { itensDaConsulta } from '../../processo-seletivo/publicacoes/previstos-do-edital';
import { nomeDoItemDoResultado } from '../item-do-resultado';
import { acompanharTrilha, nomeDosPrevistos } from '../trilha-da-classificacao';

/** Os itens do edital que publicam a classificação, cada um com os seus cálculos. */
@Component({
  selector: 'sel-itens-do-resultado',
  standalone: true,
  imports: [EmptyStateComponent, EstadoDaLeituraComponent, PageHeaderComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Classificação" description="Itens do edital que a publicam.">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="['/acompanhamento/processos', processoId()]">
          Voltar ao processo seletivo
        </a>
      </div>
    </ui-page-header>
    <section #area tabindex="-1" aria-label="Itens da classificação">
      <ui-estado-da-leitura
        [leitura]="leitura"
        naoEncontrada="Processo seletivo não encontrado ou sem permissão neste processo"
      />
      @if (leitura.situacao() === 'lida') {
        @if (itens().length === 0) {
          <ui-empty-state
            heading="Nenhum item de classificação para mostrar"
            description="O edital não declara item que publique a classificação, ou não há item nas fases disponíveis para a sua conta."
          />
        } @else {
          <ul class="u-list">
            @for (item of itens(); track item.id) {
              <li>
                <a [routerLink]="[item.id]">{{ item.nome }}</a>
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
})
export class ItensDoResultadoPage {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly area = viewChild<ElementRef<HTMLElement>>('area');

  protected readonly processoId = computed(() => this.parametros().get('id') ?? '');
  private readonly recurso = useApiResource<ProdutosPrevistosDoProcessoDto>(() =>
    produtosPrevistosRequest(this.processoId(), this.basePath),
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.area()?.nativeElement,
    { registro: this.processoId },
  );
  constructor() {
    acompanharTrilha(
      computed(() => nomeDosPrevistos(this.recurso.value())),
      () => [{ label: 'Classificação' }],
    );
  }

  protected readonly itens = computed(() => {
    const resultado = this.recurso.value();
    if (!resultado?.ok) return [];
    return itensDaConsulta(resultado.data)
      .filter((item) => item.decideClassificacao)
      .map((item) => ({ id: item.id, nome: nomeDoItemDoResultado(item) }));
  });
}
