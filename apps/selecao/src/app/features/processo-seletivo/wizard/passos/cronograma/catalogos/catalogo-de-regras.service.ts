import { TipoRegraCodigo } from '@uniplus/shared-data/selecao';
import { Injectable, inject, signal } from '@angular/core';
import { forkJoin, map } from 'rxjs';
import { coletarPaginas, type ApiResult } from '@uniplus/shared-core/http';
import { RegraCatalogoDto, RegrasCatalogoApi } from '@uniplus/shared-data/selecao';

import { ConsultaDoConjunto } from './consulta-do-conjunto';
import { LeituraDeCatalogo } from './leitura-de-catalogo';

const TIPO_REGRA_CONTAGEM = TipoRegraCodigo.CONVENCAO_CONTAGEM_PRAZO;
const TIPO_REGRA_CONSOLIDACAO = TipoRegraCodigo.REGRA_APURACAO_AVALIACAO;
const TIPO_REGRA_RECURSO = TipoRegraCodigo.REGRA_PRAZO_RECURSO;
const TIPO_REGRA_PROCEDIMENTO = TipoRegraCodigo.REGRA_PROCEDIMENTO_RECURSO;

/**
 * As regras versionadas do `rol_de_regras` que o cronograma referencia: a de recurso de uma fase,
 * o procedimento com que o recurso é julgado, o algoritmo de contagem de prazo da convenção e a
 * consolidação das notas de uma etapa de avaliação humana.
 */
@Injectable()
export class CatalogoDeRegras {
  private readonly regrasApi = inject(RegrasCatalogoApi);

  readonly regrasRecurso = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasProcedimento = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasContagem = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasConsolidacao = signal<readonly RegraCatalogoDto[]>([]);

  private readonly consultas = {
    recurso: this.consultaDoTipo(TIPO_REGRA_RECURSO),
    procedimento: this.consultaDoTipo(TIPO_REGRA_PROCEDIMENTO),
    contagem: this.consultaDoTipo(TIPO_REGRA_CONTAGEM),
    consolidacao: this.consultaDoTipo(TIPO_REGRA_CONSOLIDACAO),
  };

  private readonly leitura = new LeituraDeCatalogo({
    buscar: () =>
      forkJoin({
        recurso: this.consultas.recurso.ler(),
        procedimento: this.consultas.procedimento.ler(),
        contagem: this.consultas.contagem.ler(),
        consolidacao: this.consultas.consolidacao.ler(),
      }).pipe(map(combinarRegras)),
    aplicar: (dados) => {
      Object.values(this.consultas).forEach((consulta) => consulta.esquecer());
      this.regrasRecurso.set(dados.recurso);
      this.regrasProcedimento.set(dados.procedimento);
      this.regrasContagem.set(dados.contagem);
      this.regrasConsolidacao.set(dados.consolidacao);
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

  private consultaDoTipo(tipo: string) {
    return new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.regrasApi.listar({ tipo, cursor })),
    );
  }
}

type ResultadoDasRegras = Record<
  'recurso' | 'procedimento' | 'contagem' | 'consolidacao',
  ApiResult<readonly RegraCatalogoDto[]>
>;

function combinarRegras({ recurso, procedimento, contagem, consolidacao }: ResultadoDasRegras) {
  if (!recurso.ok) return recurso;
  if (!procedimento.ok) return procedimento;
  if (!contagem.ok) return contagem;
  if (!consolidacao.ok) return consolidacao;
  return {
    ...recurso,
    data: {
      recurso: recurso.data,
      procedimento: procedimento.data,
      contagem: contagem.data,
      consolidacao: consolidacao.data,
    },
  };
}
