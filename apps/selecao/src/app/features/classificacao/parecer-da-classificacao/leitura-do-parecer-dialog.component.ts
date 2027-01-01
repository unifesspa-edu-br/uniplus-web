import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { useApiResource, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  parecerDaInscricaoRequest,
  type LocalDaDecisao,
  type ParecerRelidoDto,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  EstadoDaLeituraComponent,
  ValorEmConsultaComponent,
  acompanharLeituraDaTela,
  mensagensDasRecusas,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { CursosDaInscricaoNoCalculoComponent } from '../../comum-das-bancas/cursos-da-inscricao-no-calculo.component';
import { mudouConfiguracao } from '../../parecer-da-banca/recusas-do-ato';
import { iniciaisEmMaiuscula } from './linha-do-parecer';
import { TABELA_DE_RECUSAS_DA_CLASSIFICACAO, pedeNovaLeitura } from './recusas-da-classificacao';

/** A inscrição que a pessoa pediu para ler, fixada no clique. */
export interface LeituraPedida {
  readonly local: LocalDaDecisao;
  readonly calculoId: string;
  readonly inscricaoId: string;
  readonly identificacao: string;
}

interface SemParecer {
  readonly titulo: string;
  readonly detalhe: string;
}

/**
 * A recusa que deixa a lista em tela para trás é dita no próprio diálogo, que cobre os avisos da
 * página. Nulo para as demais recusas.
 */
function listaParaTras(problema: ProblemDetails): SemParecer | null {
  if (mudouConfiguracao({ problema, incerta: false })) {
    const detalhe = 'Feche este diálogo e atualize a lista para continuar.';
    return { titulo: 'A configuração mudou', detalhe };
  }
  if (!pedeNovaLeitura(problema)) return null;
  const mensagens = mensagensDasRecusas(problema, TABELA_DE_RECUSAS_DA_CLASSIFICACAO);
  return { titulo: 'A lista mudou', detalhe: mensagens.join(' ') };
}

/**
 * Os dados da inscrição e o parecer já dado, com o texto complementar. O pedido sai quando o
 * diálogo abre e o que veio fica só nele: fechado o diálogo, nada é guardado.
 */
@Component({
  selector: 'sel-leitura-do-parecer-dialog',
  standalone: true,
  imports: [
    DialogComponent,
    EstadoDaLeituraComponent,
    ValorEmConsultaComponent,
    DateBrPipe,
    CursosDaInscricaoNoCalculoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './leitura-do-parecer-dialog.component.html',
})
export class LeituraDoParecerDialogComponent {
  readonly pedida = input.required<LeituraPedida>();
  /** A API recusou a leitura: a tela decide se precisa ler os dados de novo. */
  readonly recusada = output<ProblemDetails>();
  readonly fechada = output<void>();
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly corpo = viewChild<ElementRef<HTMLElement>>('corpo');
  protected readonly visivel = signal(true);
  private readonly recurso = useApiResource<ParecerRelidoDto>(() => {
    const { local, calculoId, inscricaoId } = this.pedida();
    return parecerDaInscricaoRequest(this.basePath, local, calculoId, inscricaoId);
  });
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.corpo()?.nativeElement,
    { ehAusencia: (problema) => listaParaTras(problema) !== null },
  );
  protected readonly lido = computed(() => this.recurso.data());
  protected readonly sentido = computed(() =>
    iniciaisEmMaiuscula(this.lido()?.parecer?.motivo.sentido.rotulo ?? ''),
  );
  protected readonly semParecer = computed(() => {
    const problema = this.recurso.problem();
    const recusa = problema && listaParaTras(problema);
    return recusa ?? { titulo: 'Inscrição não encontrada', detalhe: '' };
  });

  constructor() {
    effect(() => {
      const problema = this.recurso.problem();
      if (problema) untracked(() => this.recusada.emit(problema));
    });
  }
}
