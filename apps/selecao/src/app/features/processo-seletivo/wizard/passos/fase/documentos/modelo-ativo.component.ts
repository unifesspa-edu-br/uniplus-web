import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
  type OnChanges,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, type Subscription } from 'rxjs';
import { AppConfigService, resolvePortalWebUrl } from '@uniplus/shared-data/config';
import {
  ModelosDeDocumentoPublicosApi,
  type ModeloPublicoDeDocumento,
} from '@uniplus/shared-data/configuracao';

@Component({
  selector: 'sel-modelo-ativo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-label="Modelo do documento"
      aria-live="polite"
      [attr.aria-busy]="carregando() || null"
    >
      <strong>Modelo do documento</strong>
      <p>Vale o modelo ativo no momento da publicação ou da retificação do processo.</p>
      @if (erro()) {
        <p>Não foi possível consultar o modelo ativo.</p>
      } @else if (carregando()) {
        <p>Consultando o modelo ativo…</p>
      } @else if (modelo(); as ativo) {
        <p>{{ ativo.nome }} — formatos: {{ ativo.formatos.join(', ') }}</p>
        <a [href]="endereco()">Consultar os modelos de documentos</a>
      } @else {
        <p>
          Não há modelo ativo para este tipo de documento. O modelo é cadastrado na Configuração.
        </p>
      }
    </section>
  `,
})
export class ModeloAtivoComponent implements OnChanges {
  private readonly api = inject(ModelosDeDocumentoPublicosApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly config = inject(AppConfigService);
  private readonly modelos = signal<readonly ModeloPublicoDeDocumento[]>([]);
  private consulta?: Subscription;
  readonly codigoDoTipo = input<string | undefined>();
  protected readonly endereco = computed(
    () => `${resolvePortalWebUrl(this.config.config())}/modelos-de-documentos`,
  );
  protected readonly carregando = signal(false);
  protected readonly erro = signal(false);
  protected readonly modelo = computed(() =>
    this.modelos().find((modelo) => modelo.codigoDoTipoDeDocumento === this.codigoDoTipo()),
  );

  ngOnChanges(): void {
    this.consulta?.unsubscribe();
    this.modelos.set([]);
    this.erro.set(false);
    this.carregando.set(false);
    if (!this.codigoDoTipo()?.trim()) {
      return;
    }
    this.consultar();
  }

  private consultar(): void {
    this.carregando.set(true);
    this.consulta = this.api
      .listar()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (resultado) =>
          resultado.ok ? this.modelos.set(resultado.data) : this.erro.set(true),
        error: () => this.erro.set(true),
      });
  }
}
