import { HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { apiOk, coletarPaginas, isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  RegrasCatalogoApi,
  TipoRegraCodigo,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { forkJoin, map, type Observable } from 'rxjs';

import { ConsultaDoConjunto } from '../../passos/cronograma/catalogos/consulta-do-conjunto';
import { LeituraDeCatalogo } from '../../passos/cronograma/catalogos/leitura-de-catalogo';

const TIPOS_DO_PREENCHIMENTO = [
  TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
  TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
  TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO,
];

@Injectable()
export class CatalogoDasRegrasDoPreenchimento {
  private readonly api = inject(RegrasCatalogoApi);
  private readonly consultas = TIPOS_DO_PREENCHIMENTO.map(
    (tipo) =>
      new ConsultaDoConjunto(() => coletarPaginas((cursor) => this.api.listar({ tipo, cursor }))),
  );

  readonly regras = signal<readonly RegraCatalogoDto[]>([]);
  readonly leitura = new LeituraDeCatalogo<readonly RegraCatalogoDto[]>({
    buscar: () => this.ler(),
    aplicar: (regras) => {
      this.consultas.forEach((consulta) => consulta.esquecer());
      this.regras.set(regras);
    },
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
    return forkJoin(this.consultas.map((consulta) => consulta.ler())).pipe(
      map((resultados) => this.reunir(resultados)),
    );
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
