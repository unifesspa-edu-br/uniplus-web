import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  acessoAoArquivoDoRecursoRequest,
  type LocalDoJulgamentoDeRecurso,
} from '@uniplus/shared-data/selecao';
import { EMPTY, type Observable } from 'rxjs';
import { comRecusaNaTela } from '../../classificacao/recusa-e-falha-da-consulta';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';
import {
  type EscolhaDoArquivo,
  OrigemDosArquivos,
} from '../../comum-das-bancas/origem-dos-arquivos';

@Injectable()
export class OrigemDosArquivosDoRecurso extends OrigemDosArquivos {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private contexto: { local: LocalDoJulgamentoDeRecurso; julgamentoId: string } | null = null;
  readonly retirada = signal<ProblemDetails | null>(null);

  definirContexto(local: LocalDoJulgamentoDeRecurso, julgamentoId: string): void {
    this.contexto = { local, julgamentoId };
    this.retirada.set(null);
  }

  override acesso(escolha: EscolhaDoArquivo): Observable<ApiResult<{ readonly url: string }>> {
    if (!this.contexto || this.retirada()) return EMPTY;
    const pedido = comRecusaNaTela(
      acessoAoArquivoDoRecursoRequest(this.basePath, this.contexto.local, {
        julgamentoId: this.contexto.julgamentoId,
        ...escolha,
      }),
    );
    return this.http.get<ApiResult<{ readonly url: string }>>(pedido.url, {
      context: pedido.context,
      params: pedido.params,
    });
  }

  override retirouPelaRecusa(problema: ProblemDetails): boolean {
    if (!encerraAcessoAoJulgamento(problema.status)) return false;
    this.retirada.set(problema);
    return true;
  }
}
