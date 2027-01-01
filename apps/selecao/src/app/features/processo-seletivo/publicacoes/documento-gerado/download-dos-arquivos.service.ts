import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { baixarPeloAcesso, motivoDaRecusa, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  ArquivoAssinadoApi,
  DocumentoDoResultadoApi,
  type ItemDoResultado,
  type OrigemDoDocumento,
} from '@uniplus/shared-data/selecao';
import { EmptyError, Subject, firstValueFrom, takeUntil } from 'rxjs';

import { LeiturasEmOrdem } from '../../leitura';

/**
 * Cada download é uma navegação da janela: a seguinte, pedida antes de o navegador receber o
 * arquivo, pode cancelar a anterior.
 */
export const PAUSA_ENTRE_DOWNLOADS_EM_MS = 1000;

export interface ArquivoParaBaixar {
  readonly id: string;
  readonly nome: string;
  /** Quando se quer o PDF assinado desta parte, que só o item do edital recebe. */
  readonly assinadoAPedir?: { readonly item: ItemDoResultado; readonly id: string };
}

/** Os arquivos de um documento, na ordem em que se baixam. */
export interface FilaDeDownload {
  readonly origem: OrigemDoDocumento;
  readonly documentoId: string;
  readonly arquivos: readonly ArquivoParaBaixar[];
}

export interface DownloadEmCurso {
  readonly posicao: number;
  readonly total: number;
}

/** A recusa que interrompeu a fila, e de onde ela continua. */
export interface DownloadRecusado {
  readonly fila: FilaDeDownload;
  readonly posicao: number;
  readonly motivo: string;
}

const deVarios = (fila: FilaDeDownload): boolean => fila.arquivos.length > 1;

/**
 * Baixa os arquivos um de cada vez, pedindo o acesso de cada um na hora. Provido pela página: sair
 * dela interrompe a fila.
 */
@Injectable()
export class DownloadDosArquivos {
  private readonly api = inject(DocumentoDoResultadoApi);
  private readonly assinados = inject(ArquivoAssinadoApi);
  private readonly sequencias = new LeiturasEmOrdem();
  private readonly abandono = new Subject<void>();

  private readonly emCurso = signal<DownloadEmCurso | null>(null);
  private readonly interrompida = signal<DownloadRecusado | null>(null);
  private readonly avulso = signal<DownloadRecusado | null>(null);
  private readonly pedidos = signal<number | null>(null);

  readonly andamento = this.emCurso.asReadonly();
  /** A recusa que parou o download de todos; vale até ele continuar ou recomeçar. */
  readonly sequenciaInterrompida = this.interrompida.asReadonly();
  /** A recusa do último arquivo pedido sozinho. */
  readonly recusaDoArquivo = this.avulso.asReadonly();
  /** Quantos arquivos o download de todos pediu, quando chegou ao fim. */
  readonly arquivosPedidos = this.pedidos.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.abandonar());
  }

  /** Com um download em curso, o pedido não vale: nunca há dois ao mesmo tempo. */
  async baixar(fila: FilaDeDownload, desde = 0): Promise<void> {
    if (this.emCurso() !== null) return;
    const aindaVale = this.sequencias.iniciar();
    this.esquecerOAnterior(fila);
    await this.percorrer(fila, desde, aindaVale);
    if (aindaVale()) this.emCurso.set(null);
  }

  /** Cancela o pedido em curso e esquece o que os anteriores deixaram. */
  abandonar(): void {
    this.sequencias.descartar();
    this.abandono.next();
    this.emCurso.set(null);
    this.interrompida.set(null);
    this.avulso.set(null);
    this.pedidos.set(null);
  }

  /** Um arquivo pedido sozinho não desfaz o download de todos que parou: ele ainda continua. */
  private esquecerOAnterior(fila: FilaDeDownload): void {
    this.avulso.set(null);
    this.pedidos.set(null);
    if (deVarios(fila)) this.interrompida.set(null);
  }

  private registrarRecusa(recusa: DownloadRecusado): void {
    const destino = deVarios(recusa.fila) ? this.interrompida : this.avulso;
    destino.set(recusa);
  }

  private async percorrer(fila: FilaDeDownload, posicao: number, aindaVale: () => boolean) {
    this.emCurso.set({ posicao, total: fila.arquivos.length });
    const problema = await this.baixarUm(fila, posicao);
    if (!aindaVale()) return;
    if (problema !== null) {
      return this.registrarRecusa({ fila, posicao, motivo: motivoDaRecusa(problema) });
    }
    if (posicao + 1 >= fila.arquivos.length) {
      return this.pedidos.set(deVarios(fila) ? fila.arquivos.length : null);
    }
    await new Promise((continuar) => setTimeout(continuar, PAUSA_ENTRE_DOWNLOADS_EM_MS));
    if (aindaVale()) await this.percorrer(fila, posicao + 1, aindaVale);
  }

  /** A recusa da API; `null` quando o download começou ou o pedido foi abandonado. */
  private async baixarUm(fila: FilaDeDownload, posicao: number): Promise<ProblemDetails | null> {
    const acesso$ = this.pedirAcesso(fila, fila.arquivos[posicao]).pipe(takeUntil(this.abandono));
    try {
      const desfecho = await baixarPeloAcesso(() => firstValueFrom(acesso$));
      return desfecho.situacao === 'recusado' ? desfecho.problem : null;
    } catch (erro) {
      if (erro instanceof EmptyError) return null;
      throw erro;
    }
  }

  private pedirAcesso({ origem, documentoId }: FilaDeDownload, arquivo: ArquivoParaBaixar) {
    const { id: arquivoId, assinadoAPedir } = arquivo;
    if (assinadoAPedir === undefined) {
      return this.api.acessarArquivo(origem, documentoId, arquivoId);
    }
    const { item, id } = assinadoAPedir;
    return this.assinados.acessar({ item, documentoId, arquivoId }, id);
  }
}
