import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  manifestacoesDaChamadaRequest,
  type LocalDaManifestacao,
  type ManifestacaoDaChamadaDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  ListFooterComponent,
  EstadoDaLeituraComponent,
} from '@uniplus/shared-ui/components';
import { instanteLegivel } from '@uniplus/shared-utils';
import { acompanharListaNaTela } from '../chamadas/lista-na-tela';

interface LinhaDaConfirmacao {
  readonly id: string;
  readonly numero: string | null;
  readonly curso: string;
  readonly confirmadaEm: string | null;
}

function linhaDaConfirmacao(item: ManifestacaoDaChamadaDto): LinhaDaConfirmacao {
  return {
    id: item.id,
    numero: item.numeroInscricao ?? null,
    curso: item.curso?.nome ?? 'Não informado',
    confirmadaEm: item.confirmadaEm ? instanteLegivel(item.confirmadaEm) : null,
  };
}

/** Os dados internos só aparecem quando alguma linha da página os traz. */
function colunasDasLinhas(linhas: readonly LinhaDaConfirmacao[]) {
  return {
    numero: linhas.some((linha) => linha.numero !== null),
    confirmadaEm: linhas.some((linha) => linha.confirmadaEm !== null),
  };
}

/** As confirmações de interesse da chamada. A API omite o que a pessoa não pode ver. */
@Component({
  selector: 'ing-lista-de-confirmacoes',
  standalone: true,
  imports: [AlertComponent, EmptyStateComponent, EstadoDaLeituraComponent, ListFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-de-confirmacoes.component.html',
})
export class ListaDeConfirmacoesComponent {
  readonly local = input.required<LocalDaManifestacao>();
  readonly umaVez = input.required<boolean>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly lista = new ListaPorCursor<ManifestacaoDaChamadaDto>({
    escopo: computed(() => JSON.stringify(this.local())),
    pedido: (pagina) => manifestacoesDaChamadaRequest(this.basePath, this.local(), pagina),
  });
  protected readonly leitura = acompanharListaNaTela(this.lista, () =>
    this.elemento.nativeElement.querySelector('h2'),
  ).leitura;
  protected readonly linhas = computed(() =>
    ['nao-encontrada', 'acesso-negado'].includes(this.leitura.situacao())
      ? []
      : this.lista.itens().map(linhaDaConfirmacao),
  );
  protected readonly colunas = computed(() => colunasDasLinhas(this.linhas()));

  protected trocarLimite(limite: number | null): void {
    if (limite !== null) this.lista.trocarLimite(limite);
  }
}
