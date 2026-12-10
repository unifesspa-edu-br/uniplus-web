import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import {
  RascunhosDeProcessosSeletivosApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'aberto'; documento: DocumentoDaConfiguracao; etag: string }
  | { tipo: 'sem-revisao' }
  | { tipo: 'falha'; status: number; problema: ProblemDetails };
type ResultadoDaLeitura = 'atualizado' | 'falhou' | 'cancelado';
type ReceberDocumento = (resultado: ApiResult<DocumentoDaConfiguracao>) => void;
type ResolverLeitura = (resultado: ResultadoDaLeitura) => void;

@Injectable()
export class RascunhoAbertoService {
  private readonly destruicao = inject(DestroyRef);
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private chamada = Subscription.EMPTY;
  readonly estado = signal<Estado>({ tipo: 'carregando' });
  readonly idDoRascunho = signal<string | null>(null);
  readonly revisaoDivergente = signal(false);
  readonly atualizando = signal(false);

  registrarRecusa(status: number): void {
    if (status === 412) this.revisaoDivergente.set(true);
  }

  conferirRevisao(revisao: string | null): void {
    const estado = this.estado();
    if (estado.tipo !== 'aberto' || revisao === null) return;
    const normalizar = (valor: string) => valor.trim().replace(/^"|"$/g, '');
    if (normalizar(revisao) !== normalizar(estado.etag)) this.revisaoDivergente.set(true);
  }

  private receber(resultado: ApiResult<DocumentoDaConfiguracao>): void {
    if (resultado.ok) {
      const etag = resultado.headers.get('ETag');
      if (!etag) {
        this.estado.set({ tipo: 'sem-revisao' });
        return;
      }
      this.estado.set({ tipo: 'aberto', documento: resultado.data, etag });
    } else {
      this.estado.set({ tipo: 'falha', status: resultado.status, problema: resultado.problem });
    }
  }

  carregar(id: string): void {
    this.idDoRascunho.set(id);
    this.revisaoDivergente.set(false);
    this.estado.set({ tipo: 'carregando' });
    void this.ler(id, (resultado) => this.receber(resultado));
  }

  async atualizar(id: string): Promise<'atualizado' | 'falhou' | 'cancelado'> {
    this.atualizando.set(true);
    try {
      return await this.ler(id, (resultado) => this.receberAtualizacao(resultado));
    } finally {
      this.atualizando.set(false);
    }
  }

  private receberAtualizacao(resultado: ApiResult<DocumentoDaConfiguracao>): void {
    if (!resultado.ok || !resultado.headers.get('ETag')) {
      this.revisaoDivergente.set(true);
      return;
    }
    this.receber(resultado);
    this.revisaoDivergente.set(false);
  }

  private ler(
    id: string,
    receber: (resultado: ApiResult<DocumentoDaConfiguracao>) => void,
  ): Promise<'atualizado' | 'falhou' | 'cancelado'> {
    this.chamada.unsubscribe();
    return new Promise((resolve) => this.assinarLeitura(id, receber, resolve));
  }

  private assinarLeitura(id: string, receber: ReceberDocumento, resolver: ResolverLeitura): void {
    let resposta: ResultadoDaLeitura = 'cancelado';
    const leitura = this.api.obter(id).pipe(takeUntilDestroyed(this.destruicao));
    this.chamada = leitura.subscribe({
      next: (resultado) => {
        receber(resultado);
        resposta = resultadoDaLeitura(resultado);
      },
      complete: () => resolver(resposta),
    });
    this.chamada.add(() => resolver(resposta));
  }
}

function resultadoDaLeitura(
  resultado: ApiResult<DocumentoDaConfiguracao>,
): 'atualizado' | 'falhou' {
  return resultado.ok && !!resultado.headers.get('ETag') ? 'atualizado' : 'falhou';
}
