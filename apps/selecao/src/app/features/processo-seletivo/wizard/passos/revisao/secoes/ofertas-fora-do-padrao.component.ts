import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogosDeDistribuicao } from '../../vagas/catalogos-de-distribuicao.service';
import { ofertasForaDoPadrao } from '../../vagas/diferencas-do-padrao';

/**
 * As ofertas que não seguem o padrão do quadro de vagas e em que diferem dele. Os catálogos só são
 * lidos quando a seção aparece: o nome da oferta e o da referência vêm deles.
 */
@Component({
  selector: 'sel-ofertas-fora-do-padrao-na-revisao',
  templateUrl: './ofertas-fora-do-padrao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CatalogosDeDistribuicao],
})
export class OfertasForaDoPadraoNaRevisaoComponent {
  private readonly store = inject(ProcessoSeletivoStore);
  protected readonly catalogos = inject(CatalogosDeDistribuicao);

  protected readonly ofertas = computed(() =>
    ofertasForaDoPadrao(this.store.draft().vagas.ofertas, (id) => this.rotuloDaReferencia(id)),
  );

  constructor() {
    this.catalogos.carregar();
  }

  private rotuloDaReferencia(referenciaId: string | null): string {
    if (referenciaId === null) return 'não declarada';

    const referencia = this.catalogos.referencias().find((item) => item.id === referenciaId);
    return referencia === undefined
      ? `Referência gravada: ${referenciaId}`
      : `Censo ${referencia.censoReferencia} — PPI ${referencia.ppiPercentual}% · quilombola ${referencia.quilombolaPercentual}% · PcD ${referencia.pcdPercentual}% (identificador: ${referencia.id})`;
  }
}
