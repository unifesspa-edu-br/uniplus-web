import { signal } from '@angular/core';
import type { ConfiguracaoDerivacaoDto, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import {
  regrasDasModalidadesOfertadas,
  type RegraDaModalidadeOfertada,
} from './shared/regras-das-modalidades';

export class OfertaNoServidor {
  readonly regrasDasModalidades = signal<readonly RegraDaModalidadeOfertada[]>([]);
  readonly derivacoesDaOferta = signal<readonly ConfiguracaoDerivacaoDto[]>([]);

  registrarLida(dto: ProcessoSeletivoDto): void {
    this.regrasDasModalidades.set(regrasDasModalidadesOfertadas(dto));
    this.derivacoesDaOferta.set(dto.derivacoesDaOferta ?? []);
  }

  reiniciar(): void {
    this.regrasDasModalidades.set([]);
    this.derivacoesDaOferta.set([]);
  }
}
