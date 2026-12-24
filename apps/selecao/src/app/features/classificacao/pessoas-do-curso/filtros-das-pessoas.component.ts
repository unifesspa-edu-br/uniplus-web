import { ChangeDetectionStrategy, Component, computed, effect, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import type {
  ModalidadeNoCalculo,
  SituacaoNoCursoDoVocabulario,
} from '@uniplus/shared-data/selecao';
import { SelectComponent, type UiSelectOption } from '@uniplus/shared-ui/components';

import {
  enderecoDosCampos,
  haFiltro,
  opcoesDeModalidade,
  opcoesDeSituacao,
  type FiltrosDasPessoas,
  type FiltrosDoEndereco,
} from './filtros-das-pessoas';

const SO_REMANEJADAS: readonly UiSelectOption[] = [
  { value: 'true', label: 'Só quem ocupou vaga remanejada' },
];

/** Os filtros da lista. Escolher um deles pede o endereço novo, que é de onde a lista os lê. */
@Component({
  selector: 'sel-filtros-das-pessoas',
  standalone: true,
  imports: [ReactiveFormsModule, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filtros-das-pessoas.component.html',
  styleUrl: './filtros-das-pessoas.component.css',
})
export class FiltrosDasPessoasComponent {
  readonly filtros = input.required<FiltrosDasPessoas>();
  readonly modalidades = input.required<readonly ModalidadeNoCalculo[]>();
  readonly situacoesNoCurso = input.required<readonly SituacaoNoCursoDoVocabulario[]>();
  readonly podeVerModalidade = input.required<boolean>();
  readonly filtrar = output<FiltrosDoEndereco>();

  protected readonly campos = new FormGroup({
    situacao: new FormControl('', { nonNullable: true }),
    modalidade: new FormControl('', { nonNullable: true }),
    remanejadas: new FormControl('', { nonNullable: true }),
  });
  protected readonly situacoes = computed(() =>
    opcoesDeSituacao(this.situacoesNoCurso(), this.podeVerModalidade()),
  );
  protected readonly opcoes = computed(() => opcoesDeModalidade(this.modalidades()));
  protected readonly remanejadas = SO_REMANEJADAS;

  constructor() {
    effect(() => this.preencher(this.filtros()));
  }

  protected readonly comFiltro = computed(() => haFiltro(this.filtros()));

  protected aplicar(): void {
    const campos = this.campos.getRawValue();
    this.filtrar.emit(enderecoDosCampos(campos, this.podeVerModalidade()));
  }

  protected limpar(): void {
    // O botão sai da tela com os filtros: o foco vai antes para um controle que fica.
    document.getElementById('pessoas-situacao')?.focus();
    this.filtrar.emit({});
  }

  private preencher({ situacao, modalidade, remanejadas }: FiltrosDasPessoas): void {
    this.campos.setValue(
      {
        situacao: situacao ?? '',
        modalidade: modalidade ?? '',
        remanejadas: remanejadas ? 'true' : '',
      },
      { emitEvent: false },
    );
  }
}
