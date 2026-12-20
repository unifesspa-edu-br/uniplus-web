import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { razaoDaEdicaoParada } from '../../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import { bloqueioDoMomento } from '../../../shared/bloqueio-com-motivo';
import { idDoMotivoDoLimiteDaOrdem } from '../id-do-motivo-do-limite-da-ordem';
import type { EtapaForm } from '../cronograma-form';
import { EdicaoDaEtapa } from '../servicos/edicao-da-etapa.service';
import { ExpansaoDoCronograma } from '../servicos/expansao-do-cronograma.service';
import { FormularioDoCronograma } from '../servicos/formulario-do-cronograma.service';

@Component({
  selector: 'sel-cabecalho-da-etapa',
  templateUrl: './cabecalho-da-etapa.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabecalhoDaEtapaComponent {
  readonly grupo = input.required<FormGroup<EtapaForm>>();
  readonly indiceDaEtapa = input.required<number>();
  protected readonly edicao = inject(EdicaoDaEtapa);
  protected readonly expansao = inject(ExpansaoDoCronograma);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly idDoMotivoDoLimiteDaOrdem = idDoMotivoDoLimiteDaOrdem;
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  protected readonly etapas = this.cronograma.etapas;

  protected bloqueioDoMovimento(direcao: -1 | 1) {
    const posicao = this.indiceDaEtapa();
    return bloqueioDoMomento([
      razaoDaEdicaoParada(() => !this.cronograma.edicaoLiberada(), this.cronograma.idDoMotivo),
      {
        ativa: () => (direcao === -1 ? posicao === 0 : posicao === this.etapas.length - 1),
        valor: idDoMotivoDoLimiteDaOrdem('etapa', direcao, posicao),
      },
    ]);
  }
}
