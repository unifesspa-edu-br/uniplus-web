import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { rotuloDoTipoDeDecisaoLido } from '../../../shared/hidratacao/rotulo-do-tipo-de-decisao-lido';
import { MotivosDaFaseOuEtapaComponent } from '../../../shared/motivos/motivos-da-fase-ou-etapa.component';
import {
  comoMotivoNoDocumento,
  escolhidosDaEtapa,
} from '../../fase/motivos/motivos-escolhidos-da-fase';
import { MotivosEscolhidosPeloProcesso } from '../servicos/motivos-escolhidos-pelo-processo.service';

/**
 * Os motivos de decisão de uma etapa do processo que só se lê, agrupados por tipo de decisão. A
 * etapa que não toma decisão nem tem motivo escolhido não mostra a seção.
 */
@Component({
  selector: 'sel-motivos-da-etapa-em-consulta',
  imports: [MotivosDaFaseOuEtapaComponent],
  template: `
    @if (tiposDeclarados().length > 0 || escolhidos().length > 0) {
      <sel-motivos-da-fase-ou-etapa
        [faseOuEtapa]="faseOuEtapa()"
        [nomeDaFaseOuEtapa]="nomeDaEtapa()"
        [escolhidos]="escolhidos()"
        [catalogo]="[]"
        [catalogoCarregado]="false"
        [tiposDeclarados]="tiposDeclarados()"
        [rotuloDoTipoLido]="rotuloDoTipoLido()"
        [situacaoDaLeitura]="doProcesso.situacao()"
        [idBase]="'cr-motivos-da-etapa-' + etapaId()"
        modo="consulta"
      />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      grid-column: 1 / -1;
    }
    :host:empty {
      display: none;
    }
  `,
})
export class MotivosDaEtapaEmConsultaComponent {
  readonly etapaId = input.required<string>();
  readonly nomeDaEtapa = input.required<string>();
  readonly tiposDeclarados = input.required<readonly string[]>();

  private readonly store = inject(ProcessoSeletivoStore);
  protected readonly doProcesso = inject(MotivosEscolhidosPeloProcesso);

  protected readonly faseOuEtapa = computed(() => ({ etapaChave: this.etapaId() }));
  protected readonly escolhidos = computed(() =>
    escolhidosDaEtapa(this.doProcesso.escolha(), this.etapaId()).map((motivo) =>
      comoMotivoNoDocumento(motivo, this.faseOuEtapa()),
    ),
  );
  protected readonly rotuloDoTipoLido = computed(() =>
    rotuloDoTipoDeDecisaoLido(this.store.remoteSnapshot()),
  );

  constructor() {
    this.doProcesso.carregar();
  }
}
