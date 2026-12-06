import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SelectComponent } from '@uniplus/shared-ui/components';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import type { BancaDeclarada } from '../../modelos/banca.models';

type Consequencia = NonNullable<BancaDeclarada['consequenciaDaAusencia']>;

@Component({
  selector: 'sel-consequencia-da-ausencia',
  imports: [ReactiveFormsModule, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-select
      fieldLabel="Consequência da ausência"
      placeholderText="Sem consequência declarada"
      [idDoCampo]="id()"
      [choices]="escolhas()"
      [formControl]="controle"
    />
  `,
})
export class ConsequenciaDaAusenciaComponent {
  readonly id = input.required<string>();
  readonly valor = input<Consequencia | null | undefined>(null);
  readonly desabilitada = input(false);
  readonly valorChange = output<Consequencia | null>();
  private readonly catalogo = inject(CatalogoDasConsequenciasDeIndeferimento);
  protected readonly controle = new FormControl('', { nonNullable: true });

  protected readonly escolhas = computed(() => {
    const atual = this.valor();
    const opcoes = this.catalogo
      .opcoes()
      .filter((opcao) => opcao.valor !== '')
      .map((opcao) => ({
        value: opcao.valor,
        label: opcao.valor === atual?.codigo ? atual.rotulo : opcao.rotulo,
      }));
    return atual && !opcoes.some((opcao) => opcao.value === atual.codigo)
      ? [{ value: atual.codigo, label: atual.rotulo }, ...opcoes]
      : opcoes;
  });

  constructor() {
    this.controle.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((codigo) => this.escolher(codigo));
    effect(() => {
      this.controle.setValue(this.valor()?.codigo ?? '', { emitEvent: false });
      if (this.desabilitada() || this.catalogo.situacao() !== 'pronto') {
        this.controle.disable({ emitEvent: false });
      } else {
        this.controle.enable({ emitEvent: false });
      }
    });
  }

  private escolher(codigo: string): void {
    const opcao = this.catalogo.consequencias().find((item) => item.codigo === codigo);
    if (!codigo) this.valorChange.emit(null);
    else if (opcao) this.valorChange.emit(opcao as Consequencia);
  }
}
