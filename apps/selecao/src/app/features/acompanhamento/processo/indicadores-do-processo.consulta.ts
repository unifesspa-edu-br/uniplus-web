import { Injectable } from '@angular/core';
import {
  indicadoresDoProcessoRequest,
  type IndicadoresDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  ConsultaDeLeituraDoProcesso,
  type ProcessoDaConsulta,
  type SituacaoDaConsulta,
} from './consulta-de-leitura-do-processo';

export type ProcessoDosIndicadores = ProcessoDaConsulta;
export type SituacaoDosIndicadores = SituacaoDaConsulta<IndicadoresDoProcessoDto>;

@Injectable()
export class IndicadoresDoProcessoConsulta extends ConsultaDeLeituraDoProcesso<IndicadoresDoProcessoDto> {
  protected override pedido = indicadoresDoProcessoRequest;
}
