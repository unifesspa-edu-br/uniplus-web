import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  preAnalisesDoConvocadoRequest,
  type PreAnaliseDoConvocadoDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { LeituraDoCadastro, type CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import { PreAnaliseDoConvocadoComponent } from './pre-analise-do-convocado.component';

function quantasForamEncontradas(quantidade: number): string {
  if (quantidade === 0) return 'Esta pessoa candidata não tem pré-análise ligada a esta banca.';
  return quantidade === 1 ? '1 pré-análise encontrada.' : `${quantidade} pré-análises encontradas.`;
}

/**
 * As pré-análises da pessoa candidata, para quem a API diz que conduz a banca de análise. Só são
 * lidas a pedido, porque a API registra o acesso a cada leitura.
 */
@Component({
  selector: 'sel-pre-analises-do-convocado',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    PreAnaliseDoConvocadoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pre-analises-do-convocado.component.html',
})
export class PreAnalisesDoConvocadoComponent {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  /** De que cadastro as pré-análises foram pedidas; nulo até a pessoa pedir. */
  protected readonly pedida = signal<CadastroAAbrir | null>(null);
  protected readonly lista = useApiResource<readonly PreAnaliseDoConvocadoDto[]>(() => {
    const pedida = this.pedida();
    return pedida
      ? preAnalisesDoConvocadoRequest(this.basePath, pedida.local, pedida.avaliacaoId)
      : undefined;
  });
  /** Ausente para quem não conduz a banca: nada das pré-análises aparece. */
  protected readonly conhecida = computed(() => this.leitura.cadastro()?.podeDevolver != null);
  protected readonly itens = computed(() => this.lista.data() ?? []);
  protected readonly situacaoDaLeitura = computed(() => {
    if (this.lista.isLoading()) return 'Carregando as pré-análises';
    const lidas = this.lista.data();
    return lidas ? quantasForamEncontradas(lidas.length) : '';
  });
  protected readonly acompanhamento = acompanharLeitura({
    assunto: 'pré-análises',
    falha: computed(() => textoDaFalhaDaLeitura(this.lista, this.problemI18n)),
    pendente: this.lista.isLoading,
    registro: computed(() => this.pedida()?.avaliacaoId ?? null),
    recarregar: () => this.lista.reload(),
    destino: () => this.titulo()?.nativeElement,
  });

  constructor() {
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.esquecer());
    });
    effect(() => {
      const deixouDeConduzir = this.leitura.cadastro() !== null && !this.conhecida();
      if (deixouDeConduzir || this.leitura.retirada()) untracked(() => this.esquecer());
    });
  }

  protected ler(): void {
    if (this.lista.isLoading()) return;
    if (this.pedida()) this.lista.reler();
    else this.pedida.set(this.leitura.emTela());
  }

  private esquecer(): void {
    if (this.pedida() === null) return;
    this.lista.descartar();
    this.pedida.set(null);
  }
}
