import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import type {
  ArquivoDoDocumentoDoResultadoDto,
  DocumentoDoResultadoDto,
  ItemDoResultado,
  OrigemDoDocumento,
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
import { EnvioDoAssinado } from './envio-do-assinado.service';
import {
  ID_DE_COMO_ASSINAR,
  OrientacaoParaAssinarComponent,
} from './orientacao-para-assinar.component';
import { pedeAssinatura } from './parte-do-arquivo';

/** O `id` do texto que diz qual download está em curso. */
const ID_DO_ANDAMENTO = 'resultado-andamento-do-download';

interface ContextoDoEnvio {
  readonly item: ItemDoResultado | null;
  readonly documentoId: string;
}

const mesmoContexto = (a: ContextoDoEnvio, b: ContextoDoEnvio): boolean =>
  a.documentoId === b.documentoId &&
  a.item?.processoSeletivoId === b.item?.processoSeletivoId &&
  a.item?.produtoId === b.item?.produtoId;

function textoDoDownload({ posicao, total }: DownloadEmCurso): string {
  return total === 1 ? 'Baixando o arquivo…' : `Baixando ${posicao + 1} de ${total}…`;
}

/** O navegador não diz se o arquivo chegou: quem confere é a pessoa. */
function textoDoFim(total: number): string {
  return `Foram pedidos ${total} arquivos. Confira se os ${total} estão na sua pasta de downloads.`;
}

/**
 * Os arquivos gerados de um documento, com o download de um ou de todos. No item do edital, que
 * recebe o PDF assinado, vêm também como assinar e o envio.
 */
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

  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly avisoDaSequencia = viewChild<ElementRef<HTMLElement>>('avisoDaSequencia');
  private readonly avisoDoArquivo = viewChild<ElementRef<HTMLElement>>('avisoDoArquivo');

  protected readonly tamanho = formatarTamanhoDeArquivo;
  protected readonly idDoAndamento = ID_DO_ANDAMENTO;
  protected readonly sequenciaInterrompida = this.download.sequenciaInterrompida;
  protected readonly recusaDoArquivo = this.download.recusaDoArquivo;
  protected readonly ocupado = computed(() => this.download.andamento() !== null);
  protected readonly assinantes = computed(() => nomesNaOrdemDeAssinar(this.documento()));
  /** Só o item do edital recebe, por aqui, o PDF assinado. */
  private readonly item = computed(() => {
    const origem = this.origem();
    return 'chamadaId' in origem ? null : origem;
  });
  protected readonly recebeAssinado = computed(() => this.item() !== null);
  /** Sem envio do assinado não há o que atualizar: vale o documento recebido. */
  private readonly atual = computed(() =>
    this.recebeAssinado() ? this.envio.documento() : this.documento(),
  );
  protected readonly tituloDosArquivos = computed(() => {
    if (this.publicado()) return 'Arquivos do resultado';
    return this.recebeAssinado() ? 'Arquivos para assinar' : 'Arquivos da lista';
  });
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
      this.recebeAssinado() &&
      !this.publicado() &&
      this.acesso() &&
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
    if (this.publicado() || !this.recebeAssinado()) {
      return this.ocupado() ? ID_DO_ANDAMENTO : null;
    }
    return this.ocupado() ? `${ID_DE_COMO_ASSINAR} ${ID_DO_ANDAMENTO}` : ID_DE_COMO_ASSINAR;
  });
  private readonly documentoId = computed(() => this.documento().id);
  private readonly contexto = computed(
    () => ({ item: this.item(), documentoId: this.documento().id }),
    { equal: mesmoContexto },
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.download.abandonar());
    effect(() => {
      this.documentoId();
      untracked(() => this.download.abandonar());
    });
    effect(() => {
      if (!this.acesso() || this.publicado()) untracked(() => this.download.abandonar());
    });
    this.acompanharDocumento();
    this.acompanharAtualizacoes();
    focarAoAparecer(this.avisoDaSequencia);
    focarAoAparecer(this.avisoDoArquivo);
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

  private acompanharDocumento(): void {
    effect(() => {
      const { item } = this.contexto();
      if (item === null) return;
      untracked(() => {
        const documento = this.documento();
        this.envio.abrir(
          item,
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
    const id = arquivo.assinadoConfirmado?.id;
    const item = this.item();
    if (!id || !item || !this.acesso()) return;
    void this.download.baixar(this.fila([{ ...arquivo, assinadoAPedir: { item, id } }]));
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
