import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  ExigenciaDoCalculoCodigo,
  SituacaoDoDocumentoDoResultadoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { ArquivosParaAssinarComponent } from '../documento-gerado/arquivos-para-assinar.component';
import { DocumentoGerado } from '../documento-gerado/documento-gerado.service';
import { DocumentosGeradosComponent } from '../documento-gerado/documentos-gerados.component';
import { DownloadDosArquivos } from '../documento-gerado/download-dos-arquivos.service';
import { ItemDoResultadoLido } from './item-do-resultado.service';
import { OQueFaltaParaPublicarComponent } from './o-que-falta-para-publicar.component';
import { SituacaoDoResultado } from './situacao-do-resultado.service';

/**
 * O resultado da classificação de um item do edital: o que falta para publicá-lo e o documento que
 * o sistema gera a partir do cálculo, para conferência antes da publicação.
 */
@Component({
  selector: 'sel-resultado-da-classificacao',
  standalone: true,
  imports: [
    AlertComponent,
    ArquivosParaAssinarComponent,
    DocumentosGeradosComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    OQueFaltaParaPublicarComponent,
    PageHeaderComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [DocumentoGerado, SituacaoDoResultado, ItemDoResultadoLido, DownloadDosArquivos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-da-classificacao.page.html',
})
export class ResultadoDaClassificacaoPage {
  readonly id = input.required<string>();
  readonly produtoId = input.required<string>();

  private readonly permissoes = inject(PermissoesService);
  protected readonly gerado = inject(DocumentoGerado);
  protected readonly situacao = inject(SituacaoDoResultado);
  protected readonly itemLido = inject(ItemDoResultadoLido);

  protected readonly podeConfigurar = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.processosConfigurar),
  );
  protected readonly geraDocumento = computed(() => {
    const exigencia = this.situacao.impedimentos()?.exigencia.codigo;
    return exigencia === ExigenciaDoCalculoCodigo.CALCULO_EXIGIDO;
  });
  protected readonly publicado = computed(
    () => this.situacao.impedimentos()?.impedimentosDaPrimeiraPublicacao === null,
  );
  /** A conferência diz se o documento que ela viu ainda vale; outro, gerado depois, não entra. */
  protected readonly desatualizado = computed(() => {
    const visto = this.situacao.impedimentos()?.documento;
    return visto?.atual === false && visto.id === this.gerado.documento()?.id;
  });
  /** Só o documento pronto tem arquivos. */
  protected readonly documentoComArquivos = computed(() => {
    const documento = this.gerado.documento();
    const pronto = documento?.situacao.codigo === SituacaoDoDocumentoDoResultadoCodigo.PRONTO;
    return pronto && documento.arquivos.length > 0 ? documento : null;
  });
  protected readonly leitura = acompanharLeitura({
    falha: this.situacao.falhaDaConferencia,
    pendente: this.situacao.conferindo,
    recarregar: () => void this.situacao.conferir(),
    destino: () => document.getElementById('resultado-falta-titulo'),
  });
  protected readonly leituraDoDocumento = acompanharLeitura({
    falha: this.gerado.falhaDoDocumento,
    pendente: this.gerado.lendoDocumento,
    recarregar: () => void this.gerado.atualizarDocumento(),
    destino: () => document.getElementById('resultado-documento-titulo'),
  });
  protected readonly leituraDoItem = acompanharLeitura({
    falha: this.itemLido.falha,
    pendente: this.itemLido.lendo,
    recarregar: () => void this.itemLido.reler(),
    destino: () => document.getElementById('resultado-falta-titulo'),
  });

  constructor() {
    effect(() => {
      const item = { processoSeletivoId: this.id(), produtoId: this.produtoId() };
      untracked(() => {
        void this.situacao.abrir(item);
        void this.itemLido.abrir(item);
      });
    });
  }
}
