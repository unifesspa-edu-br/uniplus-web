import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import type { ApiFailure } from '@uniplus/shared-core/http';
import {
  SituacaoDoDocumentoDoResultadoCodigo,
  rotaDaOrigem,
  type ArquivoDoDocumentoDoResultadoDto,
  type DocumentoDoResultadoDto,
  type OrigemDoDocumento,
} from '@uniplus/shared-data/selecao';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

import { nomesNaOrdemDeAssinar } from './assinantes-esperados';
import { AssinadoDaParteComponent } from './assinado-da-parte.component';
import {
  DownloadDosArquivos,
  type ArquivoParaBaixar,
  type DownloadEmCurso,
  type FilaDeDownload,
} from './download-dos-arquivos.service';
import { focarAoAparecer } from './foco-da-recusa';
import { EnvioDoAssinado, envioExigeAbrir, type FimDoEnvio } from './envio-do-assinado.service';
import {
  ID_DE_COMO_ASSINAR,
  OrientacaoParaAssinarComponent,
} from './orientacao-para-assinar.component';
import { pedeAssinatura } from './parte-do-arquivo';
import { TEXTOS_DOS_ARQUIVOS } from './textos-do-documento-gerado';

const AVISO_DA_PUBLICACAO = 'O resultado foi publicado. Não é mais possível enviar o PDF assinado.';

/** O `id` do texto que diz qual download está em curso. */
const ID_DO_ANDAMENTO = 'resultado-andamento-do-download';

interface ContextoDoEnvio {
  readonly origem: OrigemDoDocumento;
  readonly documentoId: string;
}

const mesmoContexto = (a: ContextoDoEnvio, b: ContextoDoEnvio): boolean =>
  a.documentoId === b.documentoId && rotaDaOrigem('', a.origem) === rotaDaOrigem('', b.origem);

function textoDoDownload({ posicao, total }: DownloadEmCurso): string {
  return total === 1 ? 'Baixando o arquivo…' : `Baixando ${posicao + 1} de ${total}…`;
}

/** O navegador não diz se o arquivo chegou: quem confere é a pessoa. */
function textoDoFim(total: number): string {
  return `Foram pedidos ${total} arquivos. Confira se os ${total} estão na sua pasta de downloads.`;
}

/** Os arquivos gerados de um documento: baixar, como assinar e o envio do PDF assinado. */
@Component({
  selector: 'sel-arquivos-para-assinar',
  standalone: true,
  imports: [AlertComponent, OrientacaoParaAssinarComponent, AssinadoDaParteComponent],
  providers: [EnvioDoAssinado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arquivos-para-assinar.component.html',
  styleUrl: './arquivos-para-assinar.component.css',
})
export class ArquivosParaAssinarComponent {
  private readonly download = inject(DownloadDosArquivos);
  protected readonly envio = inject(EnvioDoAssinado);
  protected readonly pedeAssinatura = pedeAssinatura;

  readonly origem = input.required<OrigemDoDocumento>();
  /** O documento pronto: só ele tem arquivos. */
  readonly documento = input.required<DocumentoDoResultadoDto>();
  readonly podeBaixar = input(false);
  readonly publicado = input(false);
  readonly classeDoTitulo = input('');
  readonly textos = input(TEXTOS_DOS_ARQUIVOS);
  /** A consulta do documento foi recusada: a conta deixou de vê-lo. */
  readonly acessoRecusado = output<ApiFailure>();
  /** O documento deixou de estar pronto, e os arquivos dele deixaram de valer. */
  readonly deixouDeTerArquivos = output<DocumentoDoResultadoDto>();
  /** A API recusou um envio por algo que vale para o documento inteiro. */
  readonly envioEncerrado = output<FimDoEnvio>();
  /** O conjunto de assinados confirmados do documento mudou desde a leitura anterior. */
  readonly assinadosMudaram = output<void>();

  private readonly secao = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injetor = inject(Injector);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly avisoDaSequencia = viewChild<ElementRef<HTMLElement>>('avisoDaSequencia');
  private readonly avisoDoArquivo = viewChild<ElementRef<HTMLElement>>('avisoDoArquivo');

  protected readonly tamanho = formatarTamanhoDeArquivo;
  protected readonly idDoAndamento = ID_DO_ANDAMENTO;
  protected readonly sequenciaInterrompida = this.download.sequenciaInterrompida;
  protected readonly recusaDoArquivo = this.download.recusaDoArquivo;
  protected readonly ocupado = computed(() => this.download.andamento() !== null);
  /** Vazio até o resultado ser publicado com os arquivos já na tela. */
  protected readonly avisoDaPublicacao = linkedSignal<boolean, string>({
    source: () => this.publicado(),
    computation: (publicado, anterior) =>
      publicado && anterior?.source === false ? AVISO_DA_PUBLICACAO : '',
  });
  protected readonly assinantes = computed(() => nomesNaOrdemDeAssinar(this.documento()));
  private readonly atual = this.envio.documento;
  protected readonly partes = computed(() => this.atual()?.arquivos ?? []);
  protected readonly arquivosDisponiveis = computed(() =>
    this.publicado() ? this.partes().filter((parte) => !pedeAssinatura(parte)) : this.partes(),
  );
  protected readonly acesso = computed(
    () => this.podeBaixar() && this.atual()?.contaPodeAbrirArquivos === true,
  );
  protected readonly pdfs = computed(() => this.partes().filter(pedeAssinatura));
  protected readonly ofereceEnvio = computed(
    () =>
      !this.publicado() &&
      (this.acesso() || !envioExigeAbrir(this.origem())) &&
      this.pdfs().length > 0 &&
      this.pdfs().every(
        (parte) => parte.assinado !== undefined && parte.assinadoConfirmado !== undefined,
      ),
  );
  protected readonly faltam = computed(() =>
    this.pdfs().filter((parte) => !parte.assinadoConfirmado),
  );
  protected readonly transferencia = computed(() =>
    [...this.envio.estado().values()].some(
      ({ fase }) => fase === 'iniciando' || fase === 'enviando' || fase === 'confirmando',
    ),
  );
  protected readonly andamento = computed(() => {
    const emCurso = this.download.andamento();
    if (emCurso !== null) return textoDoDownload(emCurso);
    const pedidos = this.download.arquivosPedidos();
    return pedidos === null ? '' : textoDoFim(pedidos);
  });
  /** O que descreve cada botão: a orientação e, durante um download, o que se espera. */
  protected readonly descricao = computed(() => {
    if (this.publicado()) {
      return this.ocupado() ? ID_DO_ANDAMENTO : null;
    }
    return this.ocupado() ? `${ID_DE_COMO_ASSINAR} ${ID_DO_ANDAMENTO}` : ID_DE_COMO_ASSINAR;
  });
  private readonly documentoId = computed(() => this.documento().id);
  private readonly contexto = computed(
    () => ({ origem: this.origem(), documentoId: this.documento().id }),
    { equal: mesmoContexto },
  );

  constructor() {
    this.abandonarDownloadsQueNaoValem();
    this.acompanharDocumento();
    this.acompanharAtualizacoes();
    this.avisarQuemUsa();
    this.avisarDosAssinados();
    this.manterOFocoNaPublicacao();
    focarAoAparecer(this.avisoDaSequencia);
    focarAoAparecer(this.avisoDoArquivo);
  }

  private abandonarDownloadsQueNaoValem(): void {
    inject(DestroyRef).onDestroy(() => this.download.abandonar());
    effect(() => {
      this.documentoId();
      untracked(() => this.download.abandonar());
    });
    effect(() => {
      if (!this.acesso() || this.publicado()) untracked(() => this.download.abandonar());
    });
  }

  private acompanharAtualizacoes(): void {
    effect(() => {
      const documento = this.documento();
      const podeBaixar = this.podeBaixar();
      untracked(() =>
        this.envio.atualizarDocumento(
          podeBaixar ? documento : { ...documento, contaPodeAbrirArquivos: false },
        ),
      );
    });
  }

  private avisarQuemUsa(): void {
    effect(() => {
      const recusa = this.envio.acessoRecusado();
      if (recusa) untracked(() => this.acessoRecusado.emit(recusa));
    });
    effect(() => {
      const documento = this.envio.documento();
      if (documento && documento.situacao.codigo !== SituacaoDoDocumentoDoResultadoCodigo.PRONTO)
        untracked(() => this.deixouDeTerArquivos.emit(documento));
    });
    effect(() => {
      const fim = this.envio.envioEncerrado();
      if (fim) untracked(() => this.envioEncerrado.emit(fim.motivo));
    });
  }

  /** A primeira leitura de um documento só registra o que já estava confirmado. */
  private avisarDosAssinados(): void {
    let anterior: { readonly id: string; readonly assinados: string } | null = null;
    effect(() => {
      const documento = this.envio.documento();
      if (!documento) return;
      const assinados = documento.arquivos.map((a) => a.assinadoConfirmado?.id ?? '').join('|');
      const mudou = anterior?.id === documento.id && anterior.assinados !== assinados;
      anterior = { id: documento.id, assinados };
      if (mudou) untracked(() => this.assinadosMudaram.emit());
    });
  }

  /** O que a publicação tira da tela leva o foco ao título dos arquivos. */
  private manterOFocoNaPublicacao(): void {
    effect(() => {
      if (!this.publicado()) return;
      const focado = document.activeElement;
      if (!focado || !this.secao.contains(focado)) return;
      // Só depois de desenhar se sabe se o que tinha o foco saiu da tela.
      afterNextRender(
        () => {
          const perdido = document.activeElement === document.body;
          if (!focado.isConnected && perdido) this.titulo().nativeElement.focus();
        },
        { injector: this.injetor },
      );
    });
  }

  private acompanharDocumento(): void {
    effect(() => {
      const { origem } = this.contexto();
      untracked(() => {
        const documento = this.documento();
        this.envio.abrir(
          origem,
          this.podeBaixar() ? documento : { ...documento, contaPodeAbrirArquivos: false },
        );
      });
    });
  }

  protected baixar(arquivo: ArquivoDoDocumentoDoResultadoDto): void {
    void this.download.baixar(this.fila([arquivo]));
  }

  protected baixarTodos(): void {
    void this.download.baixar(this.fila(this.arquivosDisponiveis()));
  }

  protected abrirAssinado(arquivo: ArquivoDoDocumentoDoResultadoDto): void {
    const assinadoId = arquivo.assinadoConfirmado?.id;
    if (!assinadoId || !this.acesso()) return;
    void this.download.baixar(this.fila([{ ...arquivo, assinadoId }]));
  }

  protected continuar(fila: FilaDeDownload, posicao: number): void {
    if (this.ocupado()) return;
    // O botão que pediu sai da tela junto com o aviso.
    this.titulo().nativeElement.focus();
    void this.download.baixar(fila, posicao);
  }

  private fila(arquivos: readonly ArquivoParaBaixar[]): FilaDeDownload {
    return { origem: this.origem(), documentoId: this.documentoId(), arquivos };
  }
}
