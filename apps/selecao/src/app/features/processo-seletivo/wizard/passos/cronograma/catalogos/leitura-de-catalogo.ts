import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Observable, Subscription } from 'rxjs';
import { isApiOk, ProblemI18nService, type ApiResult } from '@uniplus/shared-core/http';

interface OrigemDoCatalogo<T> {
  readonly buscar: () => Observable<ApiResult<T>>;
  readonly aplicar: (dados: T) => void;
}

/**
 * A busca de um catálogo de referência: estado de carregamento, mensagem de falha e a guarda que
 * impede a mesma rodada de requisições de sair duas vezes quando dois passos pedem o catálogo ao
 * nascer. Uma falha libera a guarda, para a tela oferecer nova tentativa sem recarregar a página.
 *
 * Deve ser criada em contexto de injeção, porque o cancelamento acompanha o ciclo de vida do dono.
 */
export class LeituraDeCatalogo<T> {
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);

  private readonly problemas = inject(ProblemI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private iniciada = false;
  private busca?: Subscription;

  constructor(private readonly origem: OrigemDoCatalogo<T>) {}

  /** Busca uma única vez, até que uma falha reabra o caminho. */
  carregar(): void {
    if (this.iniciada) return;
    this.recarregar();
  }

  /** Busca de novo, descartando a resposta de uma busca anterior que ainda esteja em voo. */
  recarregar(): void {
    this.iniciada = true;
    this.carregando.set(true);
    this.erro.set(null);
    this.busca?.unsubscribe();
    this.busca = this.origem
      .buscar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => this.receber(resultado),
        error: (erro: unknown) => this.falhar(this.problemas.mensagemDaFalha(erro)),
      });
  }

  private receber(resultado: ApiResult<T>): void {
    if (isApiOk(resultado)) this.concluir(resultado.data);
    else this.falhar(this.problemas.mensagemDaFalha(resultado));
  }

  private concluir(dados: T): void {
    this.origem.aplicar(dados);
    this.carregando.set(false);
  }

  private falhar(mensagem: string): void {
    this.iniciada = false;
    this.erro.set(mensagem);
    this.carregando.set(false);
  }
}
