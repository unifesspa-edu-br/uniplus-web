import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { ValorLegivelDirective } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { startWith } from 'rxjs';

import { bloqueioComMotivo } from '../../../shared/bloqueio-com-motivo';
import { CatalogoDeFases } from '../catalogos/catalogo-de-fases.service';
import { CatalogoDeUnidadesDoCadastro } from '../catalogos/catalogo-de-unidades-do-cadastro.service';
import { SituacaoDosCatalogosDoCronograma } from '../catalogos/situacao-dos-catalogos-do-cronograma.service';
import { FORMULARIO_DO_PAI } from '../formulario-do-pai';
import { FormularioDoCronograma } from '../servicos/formulario-do-cronograma.service';
import { razoesDaNovaFase } from './razoes-da-nova-fase';

@Component({
  selector: 'sel-nova-fase',
  imports: [ValorLegivelDirective, ReactiveFormsModule],
  templateUrl: './nova-fase.component.html',
  viewProviders: [FORMULARIO_DO_PAI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class NovaFaseComponent {
  protected readonly catalogoDeUnidades = inject(CatalogoDeUnidadesDoCadastro);
  protected readonly unidadesSemLista = inject(SituacaoDosCatalogosDoCronograma).leituraDasUnidades
    .visivel;
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly formulario = this.cronograma.formulario;
  protected readonly fasesDisponiveis = this.cronograma.fasesDisponiveis;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  protected readonly idsDeDescricao = idsDeDescricao;
  private readonly catalogoDeFases = inject(CatalogoDeFases);
  private readonly escolha = toSignal(
    this.formulario.controls.faseAAcrescentar.valueChanges.pipe(
      startWith(this.formulario.controls.faseAAcrescentar.value),
    ),
  );
  protected readonly semEscolha = computed(() => this.escolha() === '');
  protected readonly semFasesDisponiveis = computed(
    () =>
      !this.catalogoDeFases.carregando() &&
      this.catalogoDeFases.erro() === null &&
      this.catalogoDeFases.fases().length > 0 &&
      this.fasesDisponiveis().length === 0,
  );
  protected readonly bloqueio = bloqueioComMotivo(
    razoesDaNovaFase({
      edicaoLiberada: this.edicaoLiberada,
      idDoMotivo: this.idDoMotivo,
      unidadesSemLista: this.unidadesSemLista,
      catalogoDeUnidades: this.catalogoDeUnidades,
      semFasesDisponiveis: this.semFasesDisponiveis,
      semEscolha: this.semEscolha,
    }),
  );

  protected acrescentar(): void {
    if (this.bloqueio.bloqueado()) return;
    this.cronograma.acrescentarFase();
  }
}
