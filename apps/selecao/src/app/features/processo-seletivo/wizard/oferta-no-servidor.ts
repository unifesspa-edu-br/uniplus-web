import { computed, signal } from '@angular/core';
import type {
  ConfiguracaoDerivacaoDto,
  DefinirPreenchimentoDasVagasRequest,
  ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import type { RegraEscolhida } from './documento/regra-escolhida';
import { preenchimentoGravadoDe, type PreenchimentoGravado } from './preenchimento-gravado';
import {
  regrasDasModalidadesOfertadas,
  type RegraDaModalidadeOfertada,
} from './shared/regras-das-modalidades';

/** O momento do remanejamento no preenchimento gravado; `regra` nula é gravado sem a regra. */
export interface MomentoGravado {
  readonly regra: RegraEscolhida | null;
}

export class OfertaNoServidor {
  readonly regrasDasModalidades = signal<readonly RegraDaModalidadeOfertada[]>([]);
  readonly derivacoesDaOferta = signal<readonly ConfiguracaoDerivacaoDto[]>([]);
  private readonly distribuicaoGravada = signal(false);
  readonly preenchimento = signal<PreenchimentoGravado | null>(null);
  /** `null` quando não há distribuição ou preenchimento gravado. */
  readonly momentoDoRemanejamento = computed<MomentoGravado | null>(() => {
    const preenchimento = this.preenchimento();
    if (preenchimento === null || !this.distribuicaoGravada()) return null;
    return { regra: preenchimento.regraDoMomentoDoRemanejamento };
  });

  registrarLida(dto: ProcessoSeletivoDto): void {
    this.regrasDasModalidades.set(regrasDasModalidadesOfertadas(dto));
    this.derivacoesDaOferta.set(dto.derivacoesDaOferta ?? []);
    this.distribuicaoGravada.set((dto.distribuicaoVagas?.length ?? 0) > 0);
    const lido = dto.preenchimentoDasVagas;
    this.preenchimento.set(lido ? preenchimentoGravadoDe(lido) : null);
  }

  /**
   * O servidor aceitou o preenchimento, o que só acontece depois de aceitar a distribuição: vale
   * antes da releitura, e mesmo que ela falhe.
   */
  registrarPreenchimentoGravado(aceito: DefinirPreenchimentoDasVagasRequest): void {
    this.distribuicaoGravada.set(true);
    this.preenchimento.set(preenchimentoGravadoDe(aceito));
  }

  reiniciar(): void {
    this.regrasDasModalidades.set([]);
    this.derivacoesDaOferta.set([]);
    this.distribuicaoGravada.set(false);
    this.preenchimento.set(null);
  }
}
