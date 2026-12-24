import { NOME_DO_CAMPO_DA_ETAPA } from '../nome-do-campo-da-etapa';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { ValorLegivelDirective } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { haRecusaAtiva } from '../../../shared/recusas/ordem-das-recusas';
import { RecusasDoCampoComponent } from '../../../shared/recusas/recusas-do-campo.component';
import { TiposDeDecisaoDaFaseOuEtapaComponent } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-fase-ou-etapa.component';
import { NO_TOPO_DA_ETAPA } from '../campo-da-etapa';
import type { EtapaForm } from '../cronograma-form';
import { ItensDeAvaliacaoDaEtapaComponent } from '../itens-de-avaliacao-da-etapa.component';
import { EdicaoDaEtapa } from '../servicos/edicao-da-etapa.service';
import { ExpansaoDoCronograma } from '../servicos/expansao-do-cronograma.service';
import {
  FormularioDoCronograma,
  type FaseNaLinhaDoTempo,
} from '../servicos/formulario-do-cronograma.service';
import { RecusasDoServidorNasEtapas } from '../servicos/recusas-do-servidor-nas-etapas.service';
import { BancasDaEtapaComponent } from './bancas-da-etapa.component';
import { CabecalhoDaEtapaComponent } from './cabecalho-da-etapa.component';
import { JanelaDaEtapaComponent } from './janela-da-etapa.component';
import { PublicacoesDaEtapaComponent } from './publicacoes-da-etapa.component';
import { RecursosDaEtapaComponent } from './recursos-da-etapa.component';
import { UnidadeDasBancasDaEtapaComponent } from './unidade-das-bancas-da-etapa.component';

@Component({
  selector: 'sel-editor-da-etapa',
  imports: [
    ValorLegivelDirective,
    ReactiveFormsModule,
    CabecalhoDaEtapaComponent,
    JanelaDaEtapaComponent,
    BancasDaEtapaComponent,
    PublicacoesDaEtapaComponent,
    TiposDeDecisaoDaFaseOuEtapaComponent,
    RecursosDaEtapaComponent,
    ItensDeAvaliacaoDaEtapaComponent,
    RecusasDoCampoComponent,
    UnidadeDasBancasDaEtapaComponent,
  ],
  templateUrl: './editor-da-etapa.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class EditorDaEtapaComponent {
  protected readonly nome = NOME_DO_CAMPO_DA_ETAPA;
  readonly grupo = input.required<FormGroup<EtapaForm>>();
  readonly indiceDaEtapa = input.required<number>();
  readonly fase = input.required<FaseNaLinhaDoTempo>();
  protected readonly edicao = inject(EdicaoDaEtapa);
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly expansao = inject(ExpansaoDoCronograma);
  protected readonly recusas = inject(RecusasDoServidorNasEtapas);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  protected readonly haRecusaAtiva = haRecusaAtiva;
  protected readonly topoDaEtapa = NO_TOPO_DA_ETAPA;

  protected nomeDoGrupo(): string {
    const nome = this.grupo().controls.nome.value.trim();
    return `Dados da etapa ${nome || this.indiceDaEtapa() + 1}`;
  }
}
