import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { mediaQuerySignal } from '@uniplus/shared-core/dom';
import { ProblemI18nService, useApiResource } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  type ModeloPublicoDto,
  modelosDeDocumentosRequest,
} from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  FilterBarComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
  SegmentedComponent,
  type UiSegmentedOption,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { CartaoDoModeloComponent } from './cartao-do-modelo.component';
import { filtrarPorNomeOuTipo, prepararModelosParaALista } from './modelos-na-lista';

type VisaoDosModelos = 'lista' | 'cards';

const OPCOES_DE_VISAO: readonly UiSegmentedOption<VisaoDosModelos>[] = [
  { value: 'lista', label: 'Lista', icon: 'pi-list' },
  { value: 'cards', label: 'Cards', icon: 'pi-th-large' },
];

@Component({
  selector: 'ptl-modelos-de-documentos',
  standalone: true,
  imports: [
    CartaoDoModeloComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    FilterBarComponent,
    IndicadorDaLeituraDirective,
    PageHeaderComponent,
    SegmentedComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modelos-de-documentos.page.html',
})
export class ModelosDeDocumentosPage {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly modelos = useApiResource<readonly ModeloPublicoDto[]>(() =>
    modelosDeDocumentosRequest(this.basePath),
  );
  protected readonly termoBusca = signal('');
  protected readonly opcoesDeVisao = OPCOES_DE_VISAO;
  protected readonly visao = signal<VisaoDosModelos>('cards');
  protected readonly isCompacto = mediaQuerySignal('(max-width: 599.98px)');
  protected readonly visaoEfetiva = computed<VisaoDosModelos>(() =>
    this.isCompacto() ? 'lista' : this.visao(),
  );
  protected readonly lista = computed(() => prepararModelosParaALista(this.modelos.data() ?? []));
  protected readonly encontrados = computed(() =>
    filtrarPorNomeOuTipo(this.lista(), this.termoBusca()),
  );
  protected readonly buscaComResultados = computed(
    () => !!this.termoBusca().trim() && this.encontrados().length > 0,
  );
  protected readonly textoDaContagem = computed(() => {
    if (!this.buscaComResultados()) return '';
    const quantidade = this.encontrados().length;
    return `${quantidade} ${quantidade === 1 ? 'modelo encontrado' : 'modelos encontrados'}`;
  });

  protected limparBusca(): void {
    this.termoBusca.set('');
    this.host.nativeElement.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  }

  protected escolherVisao(visao: VisaoDosModelos | null): void {
    if (visao !== null) this.visao.set(visao);
  }

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const problema = this.modelos.problem();
      if (problema) return this.problemI18n.resolve(problema).title;
      return this.modelos.error() ? this.problemI18n.semResposta().title : null;
    }),
    pendente: this.modelos.isLoading,
    recarregar: () => this.modelos.reload(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
}
