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
  type AnalisesComBancasDto,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { relerQuandoAsBancasMudarem } from '../mudancas-nas-bancas';
import {
  AnaliseDaDistribuicaoComponent,
  distribuiPessoas,
  type AnaliseComModo,
} from './analise-da-distribuicao.component';
import type { FaseComAnalises } from './fases-com-analises';

/** Uma análise como o cartão a mostra: com o que a distingue das outras da mesma fase. */
interface AnaliseNaTela {
  readonly analise: AnaliseComModo;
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
  readonly processoId = input.required<string>();
  readonly fase = input.required<FaseComAnalises>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly faseId = computed(() => this.fase().faseId);
  /** Só muda com os identificadores: reler as bancas não repete a consulta nem fecha a tela. */
  protected readonly local = computed(() => ({
    processoId: this.processoId(),
    faseId: this.faseId(),
  }));

  private readonly recurso = useApiResource<AnalisesComBancasDto>(() =>
    analisesComBancasRequest(this.basePath, this.local()),
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.host.nativeElement.querySelector('h4'),
    {
      registro: computed(() => {
        const local = this.local();
        return `${local.processoId}|${local.faseId}`;
      }),
    },
  );

  protected readonly analises = computed(() =>
    this.naTela((this.recurso.data()?.analises ?? []).filter(distribuiPessoas)),
  );

  constructor() {
    relerQuandoAsBancasMudarem(
      () => this.fase().faseId,
      () => this.recurso.reler(),
    );
  }

  private naTela(analises: readonly AnaliseComModo[]): readonly AnaliseNaTela[] {
    return analises.map((analise) => ({
      analise,
      mostrarModalidades:
        analises.filter((outra) => outra.tipo.codigo === analise.tipo.codigo).length > 1,
      etapa: this.fase().nomesDasEtapas.get(analise.etapaId ?? '') ?? null,
    }));
  }
}
