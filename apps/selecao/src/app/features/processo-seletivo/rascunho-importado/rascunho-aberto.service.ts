import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import {
  RascunhosDeProcessosSeletivosApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'aberto'; documento: DocumentoDaConfiguracao; etag: string }
  | { tipo: 'sem-revisao' }
  | { tipo: 'falha'; status: number; problema: ProblemDetails };

@Injectable()
export class RascunhoAbertoService {
  private readonly destruicao = inject(DestroyRef);
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private chamada = Subscription.EMPTY;
  readonly estado = signal<Estado>({ tipo: 'carregando' });
  readonly idDoRascunho = signal<string | null>(null);
  readonly revisaoDivergente = signal(false);

  conferirRevisao(revisao: string | null): void {
    const estado = this.estado();
    if (estado.tipo !== 'aberto' || revisao === null) return;
    const normalizar = (valor: string) => valor.trim().replace(/^"|"$/g, '');
    if (normalizar(revisao) !== normalizar(estado.etag)) this.revisaoDivergente.set(true);
  }

  private receber(
    resultado: import('@uniplus/shared-core/http').ApiResult<DocumentoDaConfiguracao>,
  ): void {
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
    this.chamada.unsubscribe();
    this.idDoRascunho.set(id);
    this.revisaoDivergente.set(false);
    this.estado.set({ tipo: 'carregando' });
    this.chamada = this.api
      .obter(id)
      .pipe(takeUntilDestroyed(this.destruicao))
      .subscribe((resultado) => this.receber(resultado));
  }
}
