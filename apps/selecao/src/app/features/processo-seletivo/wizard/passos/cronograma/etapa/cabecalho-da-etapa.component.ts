import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { primeiroMotivoAtivo } from '../../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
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
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  protected readonly etapas = this.cronograma.etapas;

  protected motivoDoMovimento(direcao: -1 | 1): string | null {
    const posicao = this.indiceDaEtapa();
    return primeiroMotivoAtivo([
      { ativa: () => this.idDoMotivo() !== null, valor: this.idDoMotivo() },
      { ativa: () => direcao === -1 && posicao === 0, valor: `cr-etapa-subir-motivo-${posicao}` },
      {
        ativa: () => direcao === 1 && posicao === this.etapas.length - 1,
        valor: `cr-etapa-descer-motivo-${posicao}`,
      },
    ]);
  }
}
