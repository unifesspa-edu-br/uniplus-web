import { ChangeDetectionStrategy, Component, computed, effect, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { ChamadaDaAgendaDto } from '@uniplus/shared-data/selecao';
import { FilterBarComponent, SelectComponent } from '@uniplus/shared-ui/components';

@Component({
  selector: 'sel-filtro-de-chamada',
  standalone: true,
  imports: [ReactiveFormsModule, FilterBarComponent, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-filter-bar ariaLabel="Filtro das sessões" [comBusca]="false">
      <div uiFilterBarSecondary class="form-grid">
        <ui-select
          fieldLabel="Chamada"
          placeholderText="Todas"
          [choices]="opcoes()"
          [formControl]="chamada"
          (escolhido)="escolher()"
        />
      </div>
    </ui-filter-bar>
  `,
})
export class FiltroDeChamadaComponent {
  readonly chamadas = input.required<readonly ChamadaDaAgendaDto[]>();
  readonly chamadaId = input.required<string | null>();
  readonly chamadaEscolhida = output<string | null>();
  protected readonly opcoes = computed(() =>
    this.chamadas().map(({ id, numero }) => ({ value: id, label: `Chamada ${numero}` })),
  );
  protected readonly chamada = new FormControl('', { nonNullable: true });

  constructor() {
    effect(() => this.chamada.setValue(this.chamadaId() ?? '', { emitEvent: false }));
  }

  protected escolher(): void {
    this.chamadaEscolhida.emit(this.chamada.value || null);
  }
}
