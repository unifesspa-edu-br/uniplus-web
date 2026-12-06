import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { ProblemI18nService, useApiResource } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  type ModeloDeDocumentoPublicoDto,
  modelosDeDocumentosRequest,
} from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { textoDoDownload } from './texto-do-download';

@Component({
  selector: 'ptl-modelos-de-documentos',
  standalone: true,
  imports: [
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    PageHeaderComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modelos-de-documentos.page.html',
  styleUrl: './modelos-de-documentos.page.css',
})
export class ModelosDeDocumentosPage {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly modelos = useApiResource<readonly ModeloDeDocumentoPublicoDto[]>(() =>
    modelosDeDocumentosRequest(this.basePath),
  );
  protected readonly textoDoDownload = textoDoDownload;
  protected readonly leitura = acompanharLeitura({
    falha: computed(() =>
      this.modelos.problem() || this.modelos.error()
        ? this.problemI18n.semResposta().title
        : null,
    ),
    pendente: this.modelos.isLoading,
    recarregar: () => this.modelos.reload(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
}
