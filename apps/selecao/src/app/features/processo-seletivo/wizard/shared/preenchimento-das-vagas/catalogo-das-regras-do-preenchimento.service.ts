import { HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { apiOk, coletarPaginas, isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  RegrasCatalogoApi,
  TipoRegraCodigo,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { forkJoin, map, type Observable } from 'rxjs';

import { LeituraDeCatalogo } from '../../passos/cronograma/catalogos/leitura-de-catalogo';

@Injectable()
export class CatalogoDasRegrasDoPreenchimento {
  private readonly api = inject(RegrasCatalogoApi);

  readonly regras = signal<readonly RegraCatalogoDto[]>([]);
  readonly leitura = new LeituraDeCatalogo<readonly RegraCatalogoDto[]>({
    buscar: () => this.ler(),
    aplicar: (regras) => this.regras.set(regras),
  });
  readonly situacao = computed<'carregando' | 'falhou' | 'pronta'>(() => {
    if (this.leitura.carregando()) return 'carregando';
    return this.leitura.erro() === null ? 'pronta' : 'falhou';
  });

  carregar(): void {
    this.leitura.carregar();
  }

  recarregar(): void {
    this.leitura.recarregar();
  }

  private ler(): Observable<ApiResult<readonly RegraCatalogoDto[]>> {
    const tipos = [
      TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
      TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
      TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO,
    ];
    return forkJoin(
      tipos.map((tipo) => coletarPaginas((cursor) => this.api.listar({ tipo, cursor }))),
    ).pipe(map((resultados) => this.reunir(resultados)));
  }

  private reunir(
    resultados: ApiResult<readonly RegraCatalogoDto[]>[],
  ): ApiResult<readonly RegraCatalogoDto[]> {
    const falha = resultados.find((resultado) => !isApiOk(resultado));
    if (falha !== undefined) return falha;
    const regras = resultados.flatMap((resultado) => (resultado.ok ? resultado.data : []));
    return apiOk(regras, 200, new HttpHeaders());
  }
}
