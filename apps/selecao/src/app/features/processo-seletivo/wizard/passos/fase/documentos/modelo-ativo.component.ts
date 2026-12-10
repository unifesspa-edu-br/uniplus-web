import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { ProblemI18nService, useApiResource } from '@uniplus/shared-core/http';
import { AppConfigService, resolvePortalWebUrl } from '@uniplus/shared-data/config';
import {
  CONFIGURACAO_BASE_PATH,
  modelosDeDocumentosRequest,
  type ModeloPublicoDto,
} from '@uniplus/shared-data/configuracao';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

@Component({
  selector: 'sel-modelo-ativo',
  imports: [FalhaDeLeituraComponent, IndicadorDaLeituraDirective, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      [attr.aria-label]="'Modelo do documento: ' + nomeDaExigencia()"
      [attr.aria-busy]="modelos.isLoading() || null"
    >
      <strong tabindex="-1">Modelo do documento</strong>
      <p>Vale o modelo ativo no momento da publicação ou da retificação do processo.</p>
      <ui-falha-de-leitura titulo="Não foi possível consultar o modelo ativo" [leitura]="leitura" />
      @if (!codigoDoTipo()?.trim()) {
        <p>
          O modelo ativo não pode ser consultado porque o tipo de documento desta exigência não foi
          identificado.
        </p>
      } @else if (modelos.isLoading()) {
        <div [uiIndicadorDaLeitura]="leitura">
          <ui-spinner spinnerSize="sm" [decorativo]="true" /> Consultando o modelo ativo…
        </div>
      } @else if (!leitura.visivel() && modelos.data()) {
        @if (modelo(); as ativo) {
          <p>{{ ativo.nome }} — formatos: {{ formatos() }}</p>
          <a [href]="endereco()" target="_blank" rel="noopener"
            >Consultar os modelos de documentos (abre em nova aba)</a
          >
        } @else {
          <p>
            Não há modelo ativo para este tipo de documento. O modelo é cadastrado na Configuração.
          </p>
        }
      }
    </section>
  `,
})
export class ModeloAtivoComponent {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly config = inject(AppConfigService);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly nomeDaExigencia = input.required<string>();
  readonly codigoDoTipo = input<string | undefined>();
  protected readonly modelos = useApiResource<readonly ModeloPublicoDto[]>(() =>
    this.codigoDoTipo()?.trim() ? modelosDeDocumentosRequest(this.basePath) : undefined,
  );
  protected readonly modelo = computed(() =>
    this.modelos.data()?.find((modelo) => modelo.codigoDoTipoDeDocumento === this.codigoDoTipo()),
  );
  protected readonly formatos = computed(() =>
    this.modelo()
      ?.arquivos.map((arquivo) => arquivo.formato)
      .join(', '),
  );
  protected readonly endereco = computed(
    () => `${resolvePortalWebUrl(this.config.config())}/modelos-de-documentos`,
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const problema = this.modelos.problem();
      if (problema) return this.problemI18n.resolve(problema).title;
      return this.modelos.error() ? this.problemI18n.semResposta().title : null;
    }),
    pendente: this.modelos.isLoading,
    recarregar: () => this.modelos.reload(),
    destino: () => this.host.nativeElement.querySelector('strong'),
  });
}
