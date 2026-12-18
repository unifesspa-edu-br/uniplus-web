import { Injectable } from '@angular/core';
import {
  distribuicoesDoProcessoRequest,
  type DistribuicoesDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  ConsultaDeLeituraDoProcesso,
  type ProcessoDaConsulta,
  type SituacaoDaConsulta,
} from './consulta-de-leitura-do-processo';

export type ProcessoDasDistribuicoes = ProcessoDaConsulta;
export type SituacaoDasDistribuicoes = SituacaoDaConsulta<DistribuicoesDoProcessoDto>;

@Injectable()
export class DistribuicoesDoProcessoConsulta extends ConsultaDeLeituraDoProcesso<DistribuicoesDoProcessoDto> {
  protected override pedido = distribuicoesDoProcessoRequest;
}
