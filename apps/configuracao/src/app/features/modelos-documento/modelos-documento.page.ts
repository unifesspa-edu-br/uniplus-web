import { ProblemI18nService } from '@uniplus/shared-core/http';
import { SituacaoDoModeloDeDocumentoCodigo } from '@uniplus/shared-data/configuracao';
import { acompanharLeitura, ComboboxComponent } from '@uniplus/shared-ui/components';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { ModelosDocumentoListaComponent } from './modelos-documento-lista.component';
import { ModelosDocumentoStore } from './modelos-documento.store';
import {
  BUSCA_TIPO_DE_DOCUMENTO,
  ROTULO_TIPO_DE_DOCUMENTO,
  TiposParaModelosService,
} from './tipos-para-modelos.service';
import { ModeloDocumentoLeituraDosTiposComponent } from './modelo-documento-leitura-dos-tipos.component';

@Component({
  selector: 'cfg-modelos-documento-page',
  imports: [
    ComboboxComponent,
    ModeloDocumentoLeituraDosTiposComponent,
    ModelosDocumentoListaComponent,
  ],
  providers: [ModelosDocumentoStore, EnvioDeArquivoDoModeloService, TiposParaModelosService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cfg-page' },
  templateUrl: './modelos-documento.page.html',
})
export class ModelosDocumentoPage {
  protected readonly rotuloTipo = ROTULO_TIPO_DE_DOCUMENTO;
  protected readonly buscaTipo = BUSCA_TIPO_DE_DOCUMENTO;
  protected readonly situacaoCodigo = SituacaoDoModeloDeDocumentoCodigo;
  protected readonly store = inject(ModelosDocumentoStore);
  protected readonly tipos = inject(TiposParaModelosService);
  private readonly problemas = inject(ProblemI18nService);
  private readonly iniciando = signal(true);
  protected readonly ocupada = computed(() => this.iniciando() || this.store.carregando());
  protected readonly falhaInesperada = signal(false);
  protected readonly leitura = acompanharLeitura({
    assunto: 'modelos de documento',
    falha: computed(
      () =>
        this.tituloDaFalhaDaLista() ??
        (this.falhaInesperada() ? this.problemas.semResposta().title : null),
    ),
    pendente: this.ocupada,
    recarregar: () => {
      void this.carregar();
    },
    destino: () => document.getElementById('titulo-lista-modelos'),
  });

  private tituloDaFalhaDaLista(): string | null {
    const problema = this.store.problemaDaLista();
    return problema ? this.problemas.resolve(problema).title : null;
  }

  constructor() {
    void this.iniciar();
  }

  private async iniciar(): Promise<void> {
    await this.carregar();
    if (!this.store.acessoNegado() && !this.falhaInesperada()) await this.tipos.carregar();
  }

  protected async carregar(): Promise<void> {
    this.iniciando.set(true);
    this.falhaInesperada.set(false);
    try {
      await this.store.carregar();
    } catch {
      this.falhaInesperada.set(true);
    } finally {
      this.iniciando.set(false);
    }
  }
}
