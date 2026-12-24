import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { FormGroup } from '@angular/forms';
import { ComboboxComponent, type UiComboboxGroup } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { haRecusaAtiva } from '../../../shared/recusas/ordem-das-recusas';
import { RecusasDoCampoComponent } from '../../../shared/recusas/recusas-do-campo.component';
import { SituacaoDosCatalogosDoCronograma } from '../catalogos/situacao-dos-catalogos-do-cronograma.service';
import type { EtapaForm } from '../cronograma-form';
import { NOME_DO_CAMPO_DA_ETAPA } from '../nome-do-campo-da-etapa';
import {
  FormularioDoCronograma,
  type FaseNaLinhaDoTempo,
} from '../servicos/formulario-do-cronograma.service';
import { RecusasDoServidorNasEtapas } from '../servicos/recusas-do-servidor-nas-etapas.service';
import { UnidadesDasBancasDasEtapas } from '../servicos/unidades-das-bancas-das-etapas.service';

const SEM_UNIDADE_PROPRIA = { value: '', label: 'Nenhuma: vale a unidade da fase' };

/** A unidade que cuida das bancas da etapa: opcional, e sem ela vale a unidade da fase. */
@Component({
  selector: 'sel-unidade-das-bancas-da-etapa',
  imports: [ComboboxComponent, RecusasDoCampoComponent],
  providers: [UnidadesDasBancasDasEtapas],
  templateUrl: './unidade-das-bancas-da-etapa.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-field' },
})
export class UnidadeDasBancasDaEtapaComponent {
  readonly grupo = input.required<FormGroup<EtapaForm>>();
  readonly indiceDaEtapa = input.required<number>();
  readonly fase = input.required<FaseNaLinhaDoTempo>();
  private readonly unidades = inject(UnidadesDasBancasDasEtapas);
  private readonly cronograma = inject(FormularioDoCronograma);
  protected readonly recusasDoServidor = inject(RecusasDoServidorNasEtapas);
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  protected readonly unidadesSemLista = inject(SituacaoDosCatalogosDoCronograma).leituraDasUnidades
    .visivel;
  protected readonly nome = NOME_DO_CAMPO_DA_ETAPA.unidadeDasBancasId;
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly haRecusaAtiva = haRecusaAtiva;

  protected readonly grupos = computed<readonly UiComboboxGroup[]>(() => [
    {
      label: 'Unidades',
      options: [
        SEM_UNIDADE_PROPRIA,
        ...this.unidades.paraEscolha().map(({ id, rotulo }) => ({ value: id, label: rotulo })),
      ],
    },
  ]);

  protected escolhida(): string {
    return this.grupo().controls.unidadeDasBancasId.value ?? '';
  }

  protected dica(): string {
    if (this.escolhida() !== '') return 'Sem informar, vale a unidade da fase.';
    const daFase = this.fase().unidade;
    return daFase === null
      ? 'Sem informar, vale a unidade da fase, que ainda não foi escolhida.'
      : `Sem informar, a unidade da fase cuida das bancas: ${daFase}.`;
  }

  /** A escolha difere do que o processo guardou: quem atua nas bancas depende da unidade nova. */
  protected mudou(): boolean {
    return this.escolhida() !== this.unidades.idGravadoNa(this.grupo().controls.id.value);
  }

  protected escolher(id: string): void {
    if (!this.edicaoLiberada()) return;
    const controle = this.grupo().controls.unidadeDasBancasId;
    controle.setValue(id || null);
    controle.markAsDirty();
  }
}
