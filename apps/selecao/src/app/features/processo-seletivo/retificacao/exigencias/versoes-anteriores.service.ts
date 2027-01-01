import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  isApiOk,
  ProblemI18nService,
  type ProblemDetails,
  type ApiResult,
} from '@uniplus/shared-core/http';
import {
  RetificacaoDoProcessoApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';

import { LeiturasEmOrdem } from '../../leitura';
import { ConsultaDoConjunto } from '../../wizard/passos/cronograma/catalogos/consulta-do-conjunto';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { exigenciasRetiradasAntes } from './exigencias-retiradas-antes';
import type { VersaoBaseDaRetificacao } from '../versao-base-da-retificacao';

export type EstadoDasVersoesAnteriores =
  | { readonly estado: 'naoLido' }
  | { readonly estado: 'lendo' }
  | { readonly estado: 'lido'; readonly documentos: readonly DocumentoDaConfiguracao[] }
  | { readonly estado: 'falha'; readonly mensagem: string };

interface ConsultasDaBase {
  readonly base: VersaoBaseDaRetificacao;
  readonly porVersao: readonly ConsultaDoConjunto<DocumentoDaConfiguracao>[];
}

@Injectable()
export class VersoesAnteriores {
  private readonly api = inject(RetificacaoDoProcessoApi);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly ordem = new LeiturasEmOrdem();
  /** Versão publicada não muda: a resposta boa vale enquanto a base for a mesma. */
  private consultas: ConsultasDaBase | null = null;
  private readonly leitura = signal<{
    base: VersaoBaseDaRetificacao;
    estado: EstadoDasVersoesAnteriores;
  } | null>(null);
  readonly estado = computed<EstadoDasVersoesAnteriores>(() => {
    const leitura = this.leitura();
    return leitura && leitura.base === this.edicao.base() ? leitura.estado : { estado: 'naoLido' };
  });

  readonly retiradasAntes = computed(() => {
    const estado = this.estado();
    const base = this.edicao.base();
    return estado.estado === 'lido' && base
      ? exigenciasRetiradasAntes(estado.documentos, base.documento)
      : { restauraveis: [], chavesDeVersoesAnteriores: [] };
  });

  async ler(): Promise<void> {
    const vigente = this.ordem.iniciar();
    const base = this.edicao.base();
    if (!base) return;
    this.leitura.set({ base, estado: { estado: 'lendo' } });
    const respostas = await Promise.all(
      this.consultasDa(base).map((consulta) => firstValueFrom(consulta.ler())),
    );
    if (!vigente() || this.edicao.base() !== base) return;
    this.leitura.set({ base, estado: this.desfecho(respostas) });
    this.registrarExigencias();
  }

  private consultasDa(base: VersaoBaseDaRetificacao): ConsultasDaBase['porVersao'] {
    if (this.consultas?.base !== base) {
      const porVersao = Array.from(
        { length: Math.max(0, base.versao - 1) },
        (_, indice) =>
          new ConsultaDoConjunto(() => this.api.lerConfiguracaoDaVersao(base.id, indice + 1)),
      );
      this.consultas = { base, porVersao };
    }
    return this.consultas.porVersao;
  }

  private registrarExigencias(): void {
    const retiradas = this.retiradasAntes().restauraveis;
    this.edicao.registrarExigenciasRetiradasAntes(
      retiradas.flatMap((item) => item.restauracao.exigencias),
    );
  }

  private desfecho(
    respostas: readonly ApiResult<DocumentoDaConfiguracao>[],
  ): EstadoDasVersoesAnteriores {
    const falha = respostas.find((resposta) => !isApiOk(resposta));
    if (falha && !isApiOk(falha)) return this.falha(falha.problem);
    const documentos = respostas.flatMap((resposta) => (isApiOk(resposta) ? [resposta.data] : []));
    return { estado: 'lido', documentos };
  }

  private falha(problema: ProblemDetails): EstadoDasVersoesAnteriores {
    return { estado: 'falha', mensagem: this.problemI18n.resolve(problema).title };
  }
}
