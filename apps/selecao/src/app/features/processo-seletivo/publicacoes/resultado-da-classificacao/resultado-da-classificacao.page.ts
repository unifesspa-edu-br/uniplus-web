import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { ArquivosParaAssinarComponent } from '../documento-gerado/arquivos-para-assinar.component';
import { documentoComArquivos } from '../documento-gerado/documento-com-arquivos';
import { DocumentoGerado } from '../documento-gerado/documento-gerado.service';
import { DocumentosGeradosComponent } from '../documento-gerado/documentos-gerados.component';
import { DownloadDosArquivos } from '../documento-gerado/download-dos-arquivos.service';
import { ItemDoResultadoLido } from './item-do-resultado.service';
import { OQueFaltaParaPublicarComponent } from './o-que-falta-para-publicar.component';
import { geraDocumento, SituacaoDoResultado } from './situacao-do-resultado.service';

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
  protected readonly item = computed(() => ({
    processoSeletivoId: this.id(),
    produtoId: this.produtoId(),
  }));

  private readonly permissoes = inject(PermissoesService);
  protected readonly gerado = inject(DocumentoGerado);
  protected readonly situacao = inject(SituacaoDoResultado);
  protected readonly itemLido = inject(ItemDoResultadoLido);

  protected readonly podeConfigurar = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.processosConfigurar),
  );
  protected readonly geraDocumento = computed(() => geraDocumento(this.situacao.impedimentos()));
  protected readonly publicado = computed(
    () => this.situacao.impedimentos()?.impedimentosDaPrimeiraPublicacao === null,
  );
  /** A conferência diz se o documento que ela viu ainda vale; outro, gerado depois, não entra. */
  protected readonly desatualizado = computed(() => {
    const visto = this.situacao.impedimentos()?.documento;
    return visto?.atual === false && visto.id === this.gerado.documento()?.id;
  });
  protected readonly documentoComArquivos = computed(() =>
    documentoComArquivos(this.gerado.documento(), this.desatualizado()),
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly avisoDaRecusa = viewChild<ElementRef<HTMLElement>>('recusa');
  private readonly arquivos = viewChild(ArquivosParaAssinarComponent, { read: ElementRef });
  private readonly registro = computed(() => `${this.id()}|${this.produtoId()}`);
  protected readonly leitura = acompanharLeitura({
    falha: this.situacao.falhaDaConferencia,
    pendente: this.situacao.conferindo,
    recarregar: () => void this.situacao.conferir(),
    registro: this.registro,
    destino: () => this.tituloEmTela(),
    recusada: computed(() => this.situacao.recusaDaConferencia() !== null),
  });
  protected readonly leituraDoDocumento = acompanharLeitura({
    falha: this.gerado.falhaDoDocumento,
    pendente: this.gerado.lendoDocumento,
    recarregar: () => void this.gerado.atualizarDocumento(),
    registro: this.registro,
    destino: () => document.getElementById('resultado-documento-titulo'),
  });
  protected readonly leituraDoItem = acompanharLeitura({
    falha: this.itemLido.falha,
    pendente: this.itemLido.lendo,
    recarregar: () => void this.itemLido.reler(),
    registro: this.registro,
    destino: () => this.tituloEmTela(),
  });

  constructor() {
    this.focarARecusa();
    effect(() => {
      const item = this.item();
      untracked(() => {
        void this.situacao.abrir(item);
        void this.itemLido.abrir(item);
      });
    });
  }

  /**
   * A API recusou o envio do assinado pelo documento inteiro: a conferência ficou para trás. Se os
   * arquivos saírem com o foco, ele vai ao título do documento.
   */
  protected async conferirDepoisDaRecusa(): Promise<void> {
    await this.situacao.reconferir();
    if (this.documentoComArquivos()) return;
    const { activeElement, body } = document;
    const nosArquivos = this.arquivos()?.nativeElement.contains(activeElement);
    if (activeElement === body || nosArquivos)
      document.getElementById('resultado-documento-titulo')?.focus();
  }

  /** O título da conferência; sem ela, o da página. */
  private tituloEmTela(): HTMLElement | null {
    const conferencia = document.getElementById('resultado-falta-titulo');
    return conferencia ?? this.host.nativeElement.querySelector('h1');
  }

  /** A recusa tira da tela o botão que a pediu: o foco vai a ela, se não foi para outro lugar. */
  private focarARecusa(): void {
    effect(() => {
      const aviso = this.avisoDaRecusa()?.nativeElement;
      if (aviso && document.activeElement === document.body) aviso.focus();
    });
  }
}
