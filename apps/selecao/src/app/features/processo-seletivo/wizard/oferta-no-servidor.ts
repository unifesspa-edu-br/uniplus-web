import { signal } from '@angular/core';
import type { ConfiguracaoDerivacaoDto, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { regraEscolhida, type RegraEscolhida } from './documento/regra-escolhida';
import {
  regrasDasModalidadesOfertadas,
  type RegraDaModalidadeOfertada,
} from './shared/regras-das-modalidades';

/** O momento do remanejamento no preenchimento gravado; `regra` nula é gravado sem a regra. */
export interface MomentoGravado {
  readonly regra: RegraEscolhida | null;
}

function momentoGravadoDe(dto: ProcessoSeletivoDto): MomentoGravado | null {
  const preenchimento = dto.preenchimentoDasVagas;
  if (!preenchimento || !dto.distribuicaoVagas?.length) return null;
  return { regra: regraEscolhida(preenchimento.regraDoMomentoDoRemanejamento) };
}

export class OfertaNoServidor {
  readonly regrasDasModalidades = signal<readonly RegraDaModalidadeOfertada[]>([]);
  readonly derivacoesDaOferta = signal<readonly ConfiguracaoDerivacaoDto[]>([]);
  /** `null` quando não há distribuição ou preenchimento gravado. */
  readonly momentoDoRemanejamento = signal<MomentoGravado | null>(null);

  registrarLida(dto: ProcessoSeletivoDto): void {
    this.regrasDasModalidades.set(regrasDasModalidadesOfertadas(dto));
    this.derivacoesDaOferta.set(dto.derivacoesDaOferta ?? []);
    this.momentoDoRemanejamento.set(momentoGravadoDe(dto));
  }

  /** O servidor aceitou o preenchimento: vale antes da releitura, e mesmo que ela falhe. */
  registrarMomentoGravado(regra: RegraEscolhida | null): void {
    this.momentoDoRemanejamento.set({ regra });
  }

  reiniciar(): void {
    this.regrasDasModalidades.set([]);
    this.derivacoesDaOferta.set([]);
    this.momentoDoRemanejamento.set(null);
  }
}
