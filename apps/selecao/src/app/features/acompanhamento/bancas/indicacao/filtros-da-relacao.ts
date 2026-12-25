import { computed, type Signal } from '@angular/core';
import {
  SituacaoDaConvocacaoCodigo,
  type ConsultaDasConvocacoes,
  type FiltrosDoResumo,
} from '@uniplus/shared-data/selecao';

import { FiltrosComBusca } from '../../../lista-de-convocados/filtros-com-busca';

export type CampoDoFiltro =
  | 'chamadaId'
  | 'situacao'
  | 'bancaId'
  | 'modalidade'
  | 'curso'
  | 'cidadeDoLocalDeOferta'
  | 'tipoDeDeficiencia';

function situacaoConhecida(valor: string | null): SituacaoDaConvocacaoCodigo | null {
  return Object.values(SituacaoDaConvocacaoCodigo).find((codigo) => codigo === valor) ?? null;
}

/** A busca e os filtros da relação. Outra conta ou análise começa sem nenhum. */
export class FiltrosDaRelacao extends FiltrosComBusca<CampoDoFiltro> {
  readonly doResumo = computed<FiltrosDoResumo>(
    () => ({
      chamadaId: this.valor('chamadaId'),
      bancaId: this.valor('bancaId'),
      modalidade: this.valor('modalidade'),
      curso: this.valor('curso'),
      cidadeDoLocalDeOferta: this.valor('cidadeDoLocalDeOferta'),
    }),
    { equal: (antes, depois) => JSON.stringify(antes) === JSON.stringify(depois) },
  );

  readonly consulta = computed<ConsultaDasConvocacoes>(() => ({
    ...this.doResumo(),
    analiseId: this.analiseId(),
    situacao: situacaoConhecida(this.valor('situacao')),
    tipoDeDeficiencia: this.valor('tipoDeDeficiencia'),
    busca: this.busca() || null,
  }));

  /** As quantidades por situação não seguem a situação, a busca nem a deficiência. */
  readonly foraDasQuantidades = computed(
    () =>
      this.busca() !== '' ||
      this.valor('situacao') !== null ||
      this.valor('tipoDeDeficiencia') !== null,
  );

  constructor(
    escopo: Signal<string>,
    private readonly analiseId: Signal<string>,
  ) {
    super(escopo);
  }
}
