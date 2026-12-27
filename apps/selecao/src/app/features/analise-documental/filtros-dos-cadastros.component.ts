import { ChangeDetectionStrategy, Component, computed, effect, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  SituacaoDoCadastroCodigo,
  type FiltroDosCadastros,
  type ResumoDosCadastrosDaBancaDto,
  type SituacaoDoCadastro,
} from '@uniplus/shared-data/selecao';
import { FilterBarComponent, SelectComponent } from '@uniplus/shared-ui/components';

@Component({
  selector: 'sel-filtros-dos-cadastros',
  standalone: true,
  imports: [ReactiveFormsModule, FilterBarComponent, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filtros-dos-cadastros.component.html',
})
export class FiltrosDosCadastrosComponent {
  readonly filtro = input.required<FiltroDosCadastros>();
  readonly resumo = input.required<ResumoDosCadastrosDaBancaDto | null>();
  readonly filtroMudou = output<Partial<FiltroDosCadastros>>();
  readonly rotuloEmAndamento = input('Em análise');
  /** Onde ninguém assume, não há cadastro disponível nem cadastro de uma só pessoa. */
  readonly seAssume = input(true);
  private readonly disponivel = computed(() =>
    this.seAssume() ? [{ value: SituacaoDoCadastroCodigo.DISPONIVEL, label: 'Disponível' }] : [],
  );
  protected readonly situacoes = computed(() => [
    ...this.disponivel(),
    { value: SituacaoDoCadastroCodigo.EM_ANALISE, label: this.rotuloEmAndamento() },
    { value: SituacaoDoCadastroCodigo.CONCLUIDA, label: 'Concluído' },
  ]);
  protected readonly modalidades = computed(() =>
    (this.resumo()?.modalidades ?? []).map(({ codigo, nome }) => ({ value: codigo, label: nome })),
  );
  protected readonly chamadas = computed(() =>
    (this.resumo()?.chamadas ?? []).flatMap(({ id, numero }) =>
      numero === undefined ? [] : [{ value: id, label: `Chamada ${numero}` }],
    ),
  );
  protected readonly situacao = new FormControl<SituacaoDoCadastro | ''>('', { nonNullable: true });
  protected readonly modalidade = new FormControl('', { nonNullable: true });
  protected readonly chamada = new FormControl('', { nonNullable: true });
  protected readonly atribuicoes = [{ value: 'meus', label: 'Só os meus' }];
  protected readonly atribuicao = new FormControl('', { nonNullable: true });

  constructor() {
    effect(() => {
      const { situacao, modalidade, chamadaId, atribuidaAMim } = this.filtro();
      this.situacao.setValue(situacao ?? '', { emitEvent: false });
      this.modalidade.setValue(modalidade ?? '', { emitEvent: false });
      this.chamada.setValue(chamadaId ?? '', { emitEvent: false });
      this.atribuicao.setValue(atribuidaAMim ? 'meus' : '', { emitEvent: false });
    });
  }

  protected escolherSituacao(): void {
    this.filtroMudou.emit({ situacao: this.situacao.value || null });
  }

  protected escolherModalidade(): void {
    this.filtroMudou.emit({ modalidade: this.modalidade.value || null });
  }

  protected escolherChamada(): void {
    this.filtroMudou.emit({ chamadaId: this.chamada.value || null });
  }

  protected escolherAtribuicao(): void {
    this.filtroMudou.emit({ atribuidaAMim: this.atribuicao.value ? true : null });
  }
}
