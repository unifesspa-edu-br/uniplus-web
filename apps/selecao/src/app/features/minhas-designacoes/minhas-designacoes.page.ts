import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MinhasDesignacoesApi, type MinhaDesignacaoDto } from '@uniplus/shared-data/selecao';
import {
  DadoDirective,
  acompanharLeitura,
  CardComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListaDeDadosComponent,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { formatarDataBr, instanteLegivel } from '@uniplus/shared-utils';

@Component({
  selector: 'sel-minhas-designacoes',
  standalone: true,
  imports: [
    CardComponent,
    DadoDirective,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListaDeDadosComponent,
    PageHeaderComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './minhas-designacoes.page.html',
  styleUrl: './minhas-designacoes.page.css',
})
export class MinhasDesignacoesPage {
  private readonly api = inject(MinhasDesignacoesApi);
  private readonly destruicao = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly designacoes = signal<readonly MinhaDesignacaoDto[]>([]);
  protected readonly situacao = signal<'carregando' | 'erro' | 'pronto'>('carregando');
  protected readonly formatarData = formatarDataBr;
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.situacao() === 'erro' ? 'A lista não foi carregada.' : null)),
    pendente: computed(() => this.situacao() === 'carregando'),
    recarregar: () => this.carregar(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.situacao.set('carregando');
    this.api
      .listar()
      .pipe(takeUntilDestroyed(this.destruicao))
      .subscribe({
        next: (resultado) => {
          if (resultado.ok) this.designacoes.set(resultado.data);
          this.situacao.set(resultado.ok ? 'pronto' : 'erro');
        },
        error: () => this.situacao.set('erro'),
      });
  }

  protected vigencia(item: MinhaDesignacaoDto): string {
    const inicio = instanteLegivel(item.vigenteDe);
    return item.vigenteAte
      ? `De ${inicio} até ${instanteLegivel(item.vigenteAte)}`
      : `De ${inicio}, sem data de fim`;
  }
}
