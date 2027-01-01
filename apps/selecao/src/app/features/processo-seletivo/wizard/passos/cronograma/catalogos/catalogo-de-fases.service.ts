import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin, map } from 'rxjs';
import { coletarPaginas, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  TipoFaseDto,
  TiposDeFaseApi,
  PrecedenciaFaseDto,
  PrecedenciasFaseApi,
} from '@uniplus/shared-data/configuracao';

import { nomeDaFasePeloCodigo } from '../../../../nome-da-fase';
import { ordemSugeridaDasFases } from '../ordem-sugerida-das-fases';
import { ConsultaDoConjunto } from './consulta-do-conjunto';
import { LeituraDeCatalogo } from './leitura-de-catalogo';

/**
 * Os tipos de fase e as precedências entre eles, cadastro de Configuração. Carrega tudo por
 * cursor até o fim, porque a ordem sugerida só se calcula com todas as fases e todas as
 * precedências.
 */
@Injectable()
export class CatalogoDeFases {
  private readonly fasesApi = inject(TiposDeFaseApi);
  private readonly precedenciasApi = inject(PrecedenciasFaseApi);

  readonly fases = signal<readonly TipoFaseDto[]>([]);
  readonly precedencias = signal<readonly PrecedenciaFaseDto[]>([]);
  readonly problemas = signal<readonly ProblemDetails[]>([]);

  /** Tipo de fase por id — o que a linha do tempo lê para saber o que exigir. */
  readonly fasePorId = computed<ReadonlyMap<string, TipoFaseDto>>(
    () => new Map(this.fases().map((fase) => [fase.id, fase])),
  );

  /**
   * O nome do tipo de fase pelo código — o que nomeia também a fase que o cronograma ainda não
   * tem. Sem o catálogo carregado, o próprio código.
   */
  readonly nomeDaFase = computed(() => nomeDaFasePeloCodigo(this.fases()));

  /** Fases em ordem cronológica sugerida pelas precedências cadastradas. */
  readonly fasesEmOrdemSugerida = computed<readonly TipoFaseDto[]>(() =>
    ordemSugeridaDasFases(this.fases(), this.precedencias()),
  );

  private readonly consultas = {
    fases: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.fasesApi.listar({ cursor })),
    ),
    precedencias: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.precedenciasApi.listar({ cursor })),
    ),
  };

  private readonly leitura = new LeituraDeCatalogo({
    buscar: () =>
      forkJoin({
        fases: this.consultas.fases.ler(),
        precedencias: this.consultas.precedencias.ler(),
      }).pipe(
        map(({ fases, precedencias }) => {
          this.problemas.set([
            ...(fases.ok ? [] : [fases.problem]),
            ...(precedencias.ok ? [] : [precedencias.problem]),
          ]);
          if (!fases.ok) return fases;
          if (!precedencias.ok) return precedencias;
          return { ...fases, data: { fases: fases.data, precedencias: precedencias.data } };
        }),
      ),
    aplicar: (dados) => {
      Object.values(this.consultas).forEach((consulta) => consulta.esquecer());
      this.fases.set(dados.fases);
      this.precedencias.set(dados.precedencias);
    },
  });

  readonly carregando = this.leitura.carregando;
  readonly erro = this.leitura.erro;

  carregar(): void {
    this.leitura.carregar();
  }

  /** Busca de novo, descartando a resposta de uma busca anterior ainda em voo. */
  recarregar(): void {
    this.leitura.recarregar();
  }
}
