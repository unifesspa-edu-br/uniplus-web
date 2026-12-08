import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ProblemI18nService, useApiResource } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  type ModeloPublicoDto,
  modelosDeDocumentosRequest,
} from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
  TextInputComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { CartaoDoModeloComponent } from './cartao-do-modelo.component';
import { filtrarPorNomeOuTipo, prepararModelosParaALista } from './modelos-na-lista';

@Component({
  selector: 'ptl-modelos-de-documentos',
  standalone: true,
  imports: [
    CartaoDoModeloComponent,
    ReactiveFormsModule,
    TextInputComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    PageHeaderComponent,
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
  protected readonly busca = new FormControl('', { nonNullable: true });
  protected readonly termo = toSignal(this.busca.valueChanges, { initialValue: '' });
  protected readonly lista = computed(() => prepararModelosParaALista(this.modelos.data() ?? []));
  protected readonly encontrados = computed(() => filtrarPorNomeOuTipo(this.lista(), this.termo()));
  protected readonly buscaComResultados = computed(
    () => !!this.termo().trim() && this.encontrados().length > 0,
  );
  protected readonly textoDaContagem = computed(() => {
    if (!this.buscaComResultados()) return '';
    const quantidade = this.encontrados().length;
    return `${quantidade} ${quantidade === 1 ? 'modelo encontrado' : 'modelos encontrados'}`;
  });

  protected limparBusca(): void {
    this.busca.setValue('');
    this.host.nativeElement.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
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
