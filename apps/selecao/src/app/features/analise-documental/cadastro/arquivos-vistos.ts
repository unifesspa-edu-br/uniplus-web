import { signal } from '@angular/core';

import type { DocumentoDoCadastro } from './documento-do-cadastro';

/**
 * Os arquivos de cada documento vistos neste cadastro aberto, para dizer quais documentos mudaram.
 * Documento sem acesso em uma das duas leituras não é comparado: a lista vazia não é uma troca.
 */
export class ArquivosVistos {
  private vistos = new Map<string, ReadonlySet<string>>();
  private semAcesso = new Set<string>();
  private readonly mudados = signal<ReadonlySet<string>>(new Set());
  readonly alterados = this.mudados.asReadonly();

  comparar(documentos: readonly DocumentoDoCadastro[]): void {
    const abertos = documentos.filter((documento) => !documento.semAcesso);
    const novos = abertos.filter((documento) => this.mudou(documento));
    this.mudados.update((chaves) => new Set([...chaves, ...novos.map(({ chave }) => chave)]));
    for (const documento of abertos) this.vistos.set(documento.chave, arquivosDe(documento));
    const fechados = documentos.filter((documento) => documento.semAcesso);
    this.semAcesso = new Set(fechados.map(({ chave }) => chave));
  }

  limpar(): void {
    this.vistos.clear();
    this.semAcesso.clear();
    this.mudados.set(new Set());
  }

  private mudou(documento: DocumentoDoCadastro): boolean {
    const antes = this.vistos.get(documento.chave) ?? this.vistos.get(documento.chaveSemItem);
    if (!antes || this.semAcesso.has(documento.chave) || this.semAcesso.has(documento.chaveSemItem))
      return false;
    const agora = arquivosDe(documento);
    return antes.size !== agora.size || [...agora].some((id) => !antes.has(id));
  }
}

function arquivosDe({ arquivos }: DocumentoDoCadastro): ReadonlySet<string> {
  return new Set(arquivos.map((arquivo) => arquivo.arquivoId));
}
