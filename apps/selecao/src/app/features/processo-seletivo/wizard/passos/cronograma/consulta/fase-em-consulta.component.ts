import { NOME_DO_CAMPO_DA_FASE } from '../../fase/nome-do-campo-da-fase';
import { NOME_DO_CAMPO_DA_ETAPA } from '../nome-do-campo-da-etapa';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { FormGroup } from '@angular/forms';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { fimDaFaseNaTela } from '../../fase/campo-da-fase';
import { FasePassoComponent } from '../../fase/fase.component';
import { EdicaoDaEtapa } from '../servicos/edicao-da-etapa.service';
import type { FaseNaLinhaDoTempo } from '../servicos/formulario-do-cronograma.service';
import { BancasEmConsultaComponent } from '../../../shared/bancas/bancas-em-consulta.component';
import { MotivosDaEtapaEmConsultaComponent } from './motivos-da-etapa-em-consulta.component';
import { LeituraDaLinhaDoTempo } from '../servicos/leitura-da-linha-do-tempo.service';
import { UnidadesDasBancasDasEtapas } from '../servicos/unidades-das-bancas-das-etapas.service';
import type { EtapaForm } from '../cronograma-form';

/** A fase de um processo que só se lê: cada declaração em texto, sem campo nem ação de edição. */
@Component({
  selector: 'sel-fase-em-consulta',
  imports: [
    ValorEmConsultaComponent,
    FasePassoComponent,
    BancasEmConsultaComponent,
    MotivosDaEtapaEmConsultaComponent,
  ],
  providers: [UnidadesDasBancasDasEtapas],
  templateUrl: './fase-em-consulta.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class FaseEmConsultaComponent {
  protected readonly nome = NOME_DO_CAMPO_DA_ETAPA;
  protected readonly nomeDoCampoDaFase = NOME_DO_CAMPO_DA_FASE;
  readonly fase = input.required<FaseNaLinhaDoTempo>();
  protected readonly edicao = inject(EdicaoDaEtapa);
  protected readonly leitura = inject(LeituraDaLinhaDoTempo);
  private readonly unidadesDasBancas = inject(UnidadesDasBancasDasEtapas);
  protected readonly etapas = computed(() => {
    const { grupo, exigencias } = this.fase();
    if (exigencias === null) return [];
    return this.leitura.etapasDaFase(grupo.controls.codigo.value, exigencias.agrupaEtapas);
  });
  protected readonly idsDasEtapas = computed(() =>
    this.etapas().flatMap((linha) => linha.grupo.controls.id.value ?? []),
  );

  protected unidadeDasBancas(etapa: FormGroup<EtapaForm>): string {
    const id = etapa.controls.unidadeDasBancasId.value;
    return id ? this.unidadesDasBancas.rotulo(id, etapa.controls.id.value) : 'A unidade da fase';
  }

  /** O Fim se lê pela mesma regra da edição: aparece quando a fase o exige ou o processo já o guarda. */
  protected fimNaConsulta(): boolean {
    const item = this.fase();
    return fimDaFaseNaTela(item.exigencias, item.grupo.controls.fim.value !== '');
  }
}
