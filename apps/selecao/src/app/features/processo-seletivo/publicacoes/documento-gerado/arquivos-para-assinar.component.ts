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
} from '@uniplus/shared-data/selecao';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

import { nomesNaOrdemDeAssinar } from './assinantes-esperados';
import {
  DownloadDosArquivos,
  type DownloadEmCurso,
  type FilaDeDownload,
} from './download-dos-arquivos.service';
import { focarAoAparecer } from './foco-da-recusa';
import {
  ID_DE_COMO_ASSINAR,
  OrientacaoParaAssinarComponent,
} from './orientacao-para-assinar.component';
import { pedeAssinatura } from './parte-do-arquivo';

/** O `id` do texto que diz qual download está em curso. */
const ID_DO_ANDAMENTO = 'resultado-andamento-do-download';

function textoDoDownload({ posicao, total }: DownloadEmCurso): string {
  return total === 1 ? 'Baixando o arquivo…' : `Baixando ${posicao + 1} de ${total}…`;
}

/** O navegador não diz se o arquivo chegou: quem confere é a pessoa. */
function textoDoFim(total: number): string {
  return `Foram pedidos ${total} arquivos. Confira se os ${total} estão na sua pasta de downloads.`;
}

/** Os arquivos gerados para assinar: como assinar, e o download de um ou de todos. */
@Component({
  selector: 'sel-arquivos-para-assinar',
  standalone: true,
  imports: [AlertComponent, OrientacaoParaAssinarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arquivos-para-assinar.component.html',
  styleUrl: './arquivos-para-assinar.component.css',
})
export class ArquivosParaAssinarComponent {
  private readonly download = inject(DownloadDosArquivos);
  protected readonly pedeAssinatura = pedeAssinatura;

  readonly processoId = input.required<string>();
  readonly produtoId = input.required<string>();
  /** O documento pronto: só ele tem arquivos. */
  readonly documento = input.required<DocumentoDoResultadoDto>();
  readonly podeBaixar = input(false);

  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly avisoDaSequencia = viewChild<ElementRef<HTMLElement>>('avisoDaSequencia');
  private readonly avisoDoArquivo = viewChild<ElementRef<HTMLElement>>('avisoDoArquivo');

  protected readonly tamanho = formatarTamanhoDeArquivo;
  protected readonly idDoAndamento = ID_DO_ANDAMENTO;
  protected readonly sequenciaInterrompida = this.download.sequenciaInterrompida;
  protected readonly recusaDoArquivo = this.download.recusaDoArquivo;
  protected readonly ocupado = computed(() => this.download.andamento() !== null);
  protected readonly assinantes = computed(() => nomesNaOrdemDeAssinar(this.documento()));
  protected readonly andamento = computed(() => {
    const emCurso = this.download.andamento();
    if (emCurso !== null) return textoDoDownload(emCurso);
    const pedidos = this.download.arquivosPedidos();
    return pedidos === null ? '' : textoDoFim(pedidos);
  });
  /** O que descreve cada botão: a orientação e, durante um download, o que se espera. */
  protected readonly descricao = computed(() =>
    this.ocupado() ? `${ID_DE_COMO_ASSINAR} ${ID_DO_ANDAMENTO}` : ID_DE_COMO_ASSINAR,
  );
  private readonly documentoId = computed(() => this.documento().id);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.download.abandonar());
    effect(() => {
      this.documentoId();
      untracked(() => this.download.abandonar());
    });
    effect(() => {
      if (!this.podeBaixar()) untracked(() => this.download.abandonar());
    });
    focarAoAparecer(this.avisoDaSequencia);
    focarAoAparecer(this.avisoDoArquivo);
  }

  protected baixar(arquivo: ArquivoDoDocumentoDoResultadoDto): void {
    void this.download.baixar(this.fila([arquivo]));
  }

  protected baixarTodos(): void {
    void this.download.baixar(this.fila(this.documento().arquivos));
  }

  protected continuar(fila: FilaDeDownload, posicao: number): void {
    if (this.ocupado()) return;
    // O botão que pediu sai da tela junto com o aviso.
    this.titulo().nativeElement.focus();
    void this.download.baixar(fila, posicao);
  }

  private fila(arquivos: readonly ArquivoDoDocumentoDoResultadoDto[]): FilaDeDownload {
    const item = { processoSeletivoId: this.processoId(), produtoId: this.produtoId() };
    return { item, documentoId: this.documentoId(), arquivos };
  }
}
