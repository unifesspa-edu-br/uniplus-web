import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { coletarPaginas, type ApiResult } from '@uniplus/shared-core/http';
import {
  RegrasCatalogoApi,
  TipoRegraCodigo,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { forkJoin, Subscription } from 'rxjs';

@Injectable()
export class CatalogoDasRegrasDoPreenchimento {
  private readonly api = inject(RegrasCatalogoApi);
  private readonly destroyRef = inject(DestroyRef);
  private leitura?: Subscription;

  readonly regras = signal<readonly RegraCatalogoDto[]>([]);
  readonly situacao = signal<'carregando' | 'falhou' | 'pronta'>('carregando');

  carregar(emConsulta = false): void {
    this.leitura?.unsubscribe();
    if (emConsulta) {
      this.regras.set([]);
      this.situacao.set('pronta');
      return;
    }
    this.situacao.set('carregando');
    this.leitura = this.ler()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultados) => this.guardar(resultados),
        error: () => this.situacao.set('falhou'),
      });
  }

  private ler() {
    const tipos = [
      TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
      TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
      TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO,
    ];
    return forkJoin(
      tipos.map((tipo) => coletarPaginas((cursor) => this.api.listar({ tipo, cursor }))),
    );
  }

  private guardar(resultados: ApiResult<readonly RegraCatalogoDto[]>[]): void {
    if (resultados.some((resultado) => !resultado.ok)) {
      this.situacao.set('falhou');
      return;
    }
    this.regras.set(resultados.flatMap((resultado) => (resultado.ok ? resultado.data : [])));
    this.situacao.set('pronta');
  }
}
