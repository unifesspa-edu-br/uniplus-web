import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  DocumentoDoResultadoApi,
  ExigenciaDoCalculoCodigo,
  type ArquivoDoDocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { firstValueFrom } from 'rxjs';

import { AberturaDeDocumento } from '../../wizard/shared/abertura-de-documento';
import { DocumentosGeradosComponent } from './documentos-gerados.component';
import { ItemDoResultadoLido } from './item-do-resultado.service';
import { OQueFaltaParaPublicarComponent } from './o-que-falta-para-publicar.component';
import { PublicacaoDoResultadoComponent } from './publicacao-do-resultado.component';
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
    DocumentosGeradosComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    OQueFaltaParaPublicarComponent,
    PageHeaderComponent,
    PublicacaoDoResultadoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [SituacaoDoResultado, ItemDoResultadoLido, AberturaDeDocumento],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-da-classificacao.page.html',
})
export class ResultadoDaClassificacaoPage {
  readonly id = input.required<string>();
  readonly produtoId = input.required<string>();

  private readonly api = inject(DocumentoDoResultadoApi);
  private readonly permissoes = inject(PermissoesService);
  protected readonly situacao = inject(SituacaoDoResultado);
  protected readonly abertura = inject(AberturaDeDocumento);
  protected readonly itemLido = inject(ItemDoResultadoLido);
  private readonly cabecalho = viewChild.required(PageHeaderComponent);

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
    return visto?.atual === false && visto.id === this.situacao.documento()?.id;
  });
  protected readonly leitura = acompanharLeitura({
    falha: this.situacao.falhaDaConferencia,
    pendente: this.situacao.conferindo,
    recarregar: () => void this.situacao.conferir(),
    destino: () => document.getElementById('resultado-falta-titulo'),
  });
  protected readonly leituraDoDocumento = acompanharLeitura({
    falha: this.situacao.falhaDoDocumento,
    pendente: this.situacao.lendoDocumento,
    recarregar: () => void this.situacao.atualizarDocumento(),
    destino: () => document.getElementById('resultado-documento-titulo'),
  });

  protected readonly leituraDoItem = acompanharLeitura({
    falha: this.itemLido.falha,
    pendente: this.itemLido.lendo,
    recarregar: () => void this.itemLido.reler(),
    destino: () => document.getElementById('resultado-falta-titulo'),
  });
  protected readonly relendo = computed(() => this.situacao.conferindo() || this.itemLido.lendo());
  /** O que a publicação leria falhou ou ficou antigo. */
  protected readonly publicacaoIncerta = computed(
    () =>
      this.situacao.falhaDaConferencia() !== null ||
      this.situacao.conferenciaVencida() ||
      this.itemLido.falha() !== null,
  );

  constructor() {
    effect(() => {
      const item = { processoSeletivoId: this.id(), produtoId: this.produtoId() };
      untracked(() => {
        this.abertura.limparErro();
        void this.situacao.abrir(item);
        void this.itemLido.abrir(item);
      });
    });
  }

  protected async reler(): Promise<void> {
    await Promise.all([this.situacao.reconferir(), this.itemLido.reler()]);
  }

  /** O botão que abriu o formulário sai da tela: o foco vai ao título. */
  protected async aoPublicar(): Promise<void> {
    await this.reler();
    this.cabecalho().focar();
  }

  protected async abrirArquivo(arquivo: ArquivoDoDocumentoDoResultadoDto): Promise<void> {
    const item = { processoSeletivoId: this.id(), produtoId: this.produtoId() };
    const documentoId = this.situacao.documento()?.id;
    if (documentoId === undefined) return;
    await this.abertura.abrir(arquivo.id, {
      pedirAcesso: () => firstValueFrom(this.api.acessarArquivo(item, documentoId, arquivo.id)),
      aindaVale: () => this.situacao.documento()?.id === documentoId,
    });
  }
}
