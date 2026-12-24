import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  analisesComBancasRequest,
  type AnaliseComBancasDto,
  type AnalisesComBancasDto,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { AnaliseDaDistribuicaoComponent } from './analise-da-distribuicao.component';
import type { FaseComAnalises } from './fases-com-analises';

/** Uma análise como o cartão a mostra: com o que a distingue das outras da mesma fase. */
interface AnaliseNaTela {
  readonly analise: AnaliseComBancasDto;
  readonly mostrarModalidades: boolean;
  readonly etapa: string | null;
}

/** As análises de uma fase e das etapas dela. */
@Component({
  selector: 'sel-distribuicao-da-fase',
  standalone: true,
  imports: [
    AnaliseDaDistribuicaoComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './distribuicao-da-fase.component.html',
  styleUrl: './distribuicao.css',
})
export class DistribuicaoDaFaseComponent {
  readonly processo = input.required<ProcessoSeletivoDto>();
  readonly fase = input.required<FaseComAnalises>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly processoId = computed(() => this.processo().id);
  private readonly faseId = computed(() => this.fase().faseId);
  /** Só muda com os identificadores: reler o processo não repete a consulta nem fecha a tela. */
  protected readonly local = computed(() => ({
    processoId: this.processoId(),
    faseId: this.faseId(),
  }));

  private readonly recurso = useApiResource<AnalisesComBancasDto>(() =>
    analisesComBancasRequest(this.basePath, this.local()),
  );
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, () =>
    this.host.nativeElement.querySelector('h4'),
  );

  protected readonly analises = computed(() => this.naTela(this.recurso.data()?.analises ?? []));
  protected readonly podeAlterar = computed(() => this.recurso.data()?.podeAlterar === true);

  private naTela(analises: readonly AnaliseComBancasDto[]): readonly AnaliseNaTela[] {
    return analises.map((analise) => ({
      analise,
      mostrarModalidades:
        analises.filter((outra) => outra.tipo.codigo === analise.tipo.codigo).length > 1,
      etapa: this.nomeDaEtapa(analise.etapaId),
    }));
  }

  private nomeDaEtapa(etapaId: string | null): string | null {
    const etapa = this.processo().etapas.find((candidata) => candidata.id === etapaId);
    return etapa?.identificacao.nome ?? null;
  }
}
