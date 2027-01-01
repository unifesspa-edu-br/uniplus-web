import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { ChamadaDaAvaliacaoBiopsicossocialDto } from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  PageHeaderComponent,
  SelectComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { rotaDoAcompanhamento } from '../acompanhamento/processo/aba-do-processo';
import { ConvocadosDaChamadaComponent } from './convocados-da-chamada.component';
import { leituraDasChamadas } from './leitura-das-chamadas';
import {
  RecusaDosConvocadosComponent,
  recusaDoAcessoNegado,
  type RecusaDosConvocados,
} from './recusa-dos-convocados.component';

function deMaiorNumero(chamadas: readonly ChamadaDaAvaliacaoBiopsicossocialDto[]): string | null {
  const ordenadas = [...chamadas].sort((uma, outra) => outra.numero - uma.numero);
  return ordenadas[0]?.id ?? null;
}

/**
 * Os convocados para a avaliação biopsicossocial de um processo, para quem tem designação numa banca
 * dela. Só consulta; a chamada abre na de maior número.
 */
@Component({
  selector: 'sel-convocados-da-avaliacao-biopsicossocial-page',
  standalone: true,
  imports: [
    ConvocadosDaChamadaComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    FormsModule,
    PageHeaderComponent,
    RecusaDosConvocadosComponent,
    RouterLink,
    SelectComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './convocados-da-avaliacao-biopsicossocial.page.html',
  styles: `
    :host,
    .pagina {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
    }

    .pagina p {
      margin: 0;
    }
  `,
})
export class ConvocadosDaAvaliacaoBiopsicossocialPage {
  readonly id = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  private readonly leituraDaRota = leituraDasChamadas(this.id);
  protected readonly leitura = acompanharLeituraDaTela(this.leituraDaRota, () => this.titulo(), {
    registro: this.id,
  });

  protected readonly acessoNegado = computed(() =>
    recusaDoAcessoNegado(this.leituraDaRota.problem()),
  );

  private readonly chamadas = computed(() => this.leituraDaRota.data()?.chamadas ?? []);
  private readonly escolhida = linkedSignal<
    readonly ChamadaDaAvaliacaoBiopsicossocialDto[],
    string | null
  >({
    source: this.chamadas,
    computation: (chamadas, anterior) => {
      const mantida = chamadas.find(({ id }) => id === anterior?.value);
      return mantida?.id ?? deMaiorNumero(chamadas);
    },
  });
  protected readonly chamada = computed(
    () => this.chamadas().find(({ id }) => id === this.escolhida()) ?? null,
  );
  /** A recusa que a chamada em tela recebeu; outra chamada começa sem ela. */
  protected readonly recusaDaChamada = linkedSignal<
    ChamadaDaAvaliacaoBiopsicossocialDto | null,
    RecusaDosConvocados | null
  >({ source: this.chamada, computation: () => null });
  protected readonly escolhas = computed(() =>
    this.chamadas().map(({ id, numero }) => ({ value: id, label: `${numero}ª chamada` })),
  );
  protected readonly rotaDoProcesso = computed(() => rotaDoAcompanhamento(this.id()));

  protected escolher(chamadaId: string): void {
    this.escolhida.set(chamadaId);
  }

  /** O controle em uso pode sair com a lista: o foco vai para o título. */
  protected recusar(recusa: RecusaDosConvocados): void {
    this.recusaDaChamada.set(recusa);
    afterNextRender(
      () => {
        if (document.activeElement === document.body) this.titulo()?.focus();
      },
      { injector: this.injector },
    );
  }

  private titulo(): HTMLElement | null {
    return this.host.nativeElement.querySelector('h1');
  }
}
