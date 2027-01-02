import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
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
import type {
  ChamadaDoResultado,
  ConferenciaDoResultadoPreliminar,
  DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import { AlertComponent, acompanharLeitura } from '@uniplus/shared-ui/components';

import { ArquivosParaAssinarComponent } from '../../processo-seletivo/publicacoes/documento-gerado/arquivos-para-assinar.component';
import { documentoComArquivos } from '../../processo-seletivo/publicacoes/documento-gerado/documento-com-arquivos';
import { DocumentoGerado } from '../../processo-seletivo/publicacoes/documento-gerado/documento-gerado.service';
import { DocumentosGeradosComponent } from '../../processo-seletivo/publicacoes/documento-gerado/documentos-gerados.component';
import { DownloadDosArquivos } from '../../processo-seletivo/publicacoes/documento-gerado/download-dos-arquivos.service';
import type { FimDoEnvio } from '../../processo-seletivo/publicacoes/documento-gerado/envio-do-assinado.service';
import { FechamentoDaLista } from './fechamento-da-lista.service';
import { TEXTOS_DA_LISTA, TEXTOS_DOS_ARQUIVOS_DA_LISTA } from './textos-da-lista';

/** A recusa da publicação que também diz que a lista fechada ficou para trás. */
const LISTA_DESATUALIZADA = 'uniplus.selecao.documento_do_resultado.documento_desatualizado';
/** A recusa da publicação que diz que o resultado já foi publicado. */
const JA_PUBLICADO = 'uniplus.selecao.ato_do_processo.produto_ja_publicado';

/** A lista do resultado da chamada: fechar, abrir os arquivos e enviar os assinados. */
@Component({
  selector: 'sel-lista-da-chamada',
  standalone: true,
  imports: [AlertComponent, ArquivosParaAssinarComponent, DocumentosGeradosComponent],
  providers: [DocumentoGerado, FechamentoDaLista, DownloadDosArquivos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-da-chamada.component.html',
  styleUrl: './secao-da-conferencia.css',
})
export class ListaDaChamadaComponent {
  readonly chamada = input.required<ChamadaDoResultado>();
  readonly conferencia = input.required<ConferenciaDoResultadoPreliminar>();
  /** `id` do texto que diz por que, com a conferência como está, não se fecha a lista. */
  readonly esperaDaConferencia = input<string | null>(null);
  /** Um pedido teve resposta que muda a conferência: ela precisa ser relida. */
  readonly respondido = output<void>();
  readonly acessoRecusado = output<ApiFailure>();

  protected readonly gerado = inject(DocumentoGerado);
  protected readonly fechamento = inject(FechamentoDaLista);
  protected readonly textos = TEXTOS_DA_LISTA;
  protected readonly textosDosArquivos = TEXTOS_DOS_ARQUIVOS_DA_LISTA;
  private readonly arquivos = viewChild(ArquivosParaAssinarComponent, { read: ElementRef });
  readonly fechando = this.gerado.pedindo;
  protected readonly ocupado = computed(
    () => this.fechando() || this.esperaDaConferencia() !== null,
  );
  /** A lista que a API recusou como desatualizada ao receber o assinado. */
  private readonly listaRecusada = linkedSignal<ChamadaDoResultado, string | null>({
    source: () => this.chamada(),
    computation: () => null,
  });
  private readonly publicadoSegundoOEnvio = linkedSignal({
    source: () => this.chamada(),
    computation: () => false,
  });
  /** A API é quem diz que a lista ficou para trás: na recusa do envio ou na conferência. */
  protected readonly desatualizada = computed(() => {
    const id = this.gerado.documento()?.id;
    if (id !== undefined && id === this.listaRecusada()) return true;
    return this.conferencia().lista?.id === id && this.aponta(LISTA_DESATUALIZADA);
  });
  protected readonly publicado = computed(
    () => this.publicadoSegundoOEnvio() || !!this.conferencia().ato || this.aponta(JA_PUBLICADO),
  );
  protected readonly listaPronta = computed(() =>
    documentoComArquivos(this.gerado.documento(), this.desatualizada()),
  );
  protected readonly podeAbrir = computed(
    () =>
      this.conferencia().contaPodeAbrirArquivos === true &&
      this.listaPronta()?.contaPodeAbrirArquivos === true,
  );
  protected readonly leituraDoDocumento = acompanharLeitura({
    falha: this.gerado.falhaDoDocumento,
    pendente: this.gerado.lendoDocumento,
    recarregar: () => void this.gerado.atualizarDocumento(),
    destino: () => document.getElementById('resultado-documento-titulo'),
  });

  constructor() {
    this.acompanharAChamada();
    this.avisarDaRecusaDeAcesso();
  }

  esquecerRecusa(): void {
    this.fechamento.esquecerRecusa();
  }

  protected async fechar(): Promise<void> {
    if (this.ocupado()) return;
    if (await this.fechamento.fechar()) this.respondido.emit();
  }

  /** A consulta dos arquivos viu a lista substituída: o que sai da tela leva o foco junto. */
  protected mostrarSemArquivos(documento: DocumentoDoResultadoDto): void {
    this.tirarOFocoDosArquivos();
    this.gerado.mostrar(documento);
  }

  /** A recusa vale para a lista inteira: a tela age sem esperar a conferência. */
  protected encerrarEnvio(motivo: FimDoEnvio): void {
    if (motivo === 'resultado-publicado') this.publicadoSegundoOEnvio.set(true);
    else this.retirarListaRecusada();
    this.respondido.emit();
  }

  private retirarListaRecusada(): void {
    this.tirarOFocoDosArquivos();
    this.listaRecusada.set(this.gerado.documento()?.id ?? null);
  }

  /** Vai ao título o foco que está nos arquivos, prestes a sair, ou que já se perdeu. */
  private tirarOFocoDosArquivos(): void {
    const { activeElement, body } = document;
    const nosArquivos = this.arquivos()?.nativeElement.contains(activeElement);
    if (activeElement === body || nosArquivos)
      document.getElementById('resultado-documento-titulo')?.focus();
  }

  private aponta(recusa: string): boolean {
    return this.conferencia().impedimentos.some(({ codigo }) => codigo === recusa);
  }

  private acompanharAChamada(): void {
    effect(() => {
      const chamada = this.chamada();
      untracked(() => this.fechamento.abrir(chamada));
    });
    effect(() => {
      const lista = this.conferencia().lista ?? null;
      untracked(() => this.gerado.mostrar(lista));
    });
  }

  private avisarDaRecusaDeAcesso(): void {
    effect(() => {
      const recusa = this.gerado.acessoRecusado();
      if (recusa) untracked(() => this.acessoRecusado.emit(recusa));
    });
  }
}
