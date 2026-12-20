import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { bloqueioComMotivo } from '../../../shared/bloqueio-com-motivo';
import { SituacaoDosCatalogosDoCronograma } from '../catalogos/situacao-dos-catalogos-do-cronograma.service';
import type { EtapaForm } from '../cronograma-form';
import { EdicaoDaEtapa } from '../servicos/edicao-da-etapa.service';
import { ExpansaoDoCronograma } from '../servicos/expansao-do-cronograma.service';
import { FormularioDoCronograma } from '../servicos/formulario-do-cronograma.service';
import { ConfiguracaoDoRecursoDaEtapaComponent } from './configuracao-do-recurso-da-etapa.component';

@Component({
  selector: 'sel-recursos-da-etapa',
  imports: [ConfiguracaoDoRecursoDaEtapaComponent],
  templateUrl: './recursos-da-etapa.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecursosDaEtapaComponent {
  readonly grupo = input.required<FormGroup<EtapaForm>>();
  readonly indiceDaEtapa = input.required<number>();
  protected readonly edicao = inject(EdicaoDaEtapa);
  protected readonly expansao = inject(ExpansaoDoCronograma);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly situacao = inject(SituacaoDosCatalogosDoCronograma);
  protected readonly semRegra = () =>
    !this.situacao.carregando() && !this.situacao.erro() && !this.edicao.temRegraDeRecurso();
  private razaoDaEdicao() {
    const cronograma = this.cronograma;
    return {
      ativa: () => !cronograma.edicaoLiberada(),
      // O motivo é lido ao decidir, pois pode mudar depois da criação da lista.
      get valor() {
        return cronograma.idDoMotivo();
      },
    };
  }
  private razaoDaRegra() {
    const posicao = this.indiceDaEtapa;
    return {
      ativa: () => this.semRegra(),
      get valor() {
        return `cr-recurso-sem-regra-${posicao()}`;
      },
    };
  }
  protected readonly bloqueio = bloqueioComMotivo([this.razaoDaEdicao(), this.razaoDaRegra()]);

  protected acrescentar(): void {
    if (this.bloqueio.bloqueado()) return;
    this.edicao.acrescentarRecursoNaEtapa(this.grupo());
  }
}
