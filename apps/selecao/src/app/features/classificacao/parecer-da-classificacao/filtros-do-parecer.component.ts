import { ChangeDetectionStrategy, Component, computed, effect, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type {
  FiltroDosPareceres,
  FiltroPelaSituacaoDoParecerCodigo,
  GrupoDeCausasDto,
  SentidoDoParecerCodigo,
} from '@uniplus/shared-data/selecao';
import { FilterBarComponent, SelectComponent } from '@uniplus/shared-ui/components';

const SENTIDOS = [
  { value: 'FAVORAVEL', label: 'Favorável' },
  { value: 'DESFAVORAVEL', label: 'Desfavorável' },
] as const;

const SITUACOES = [
  { value: 'PENDENTE', label: 'Precisa de parecer' },
  { value: 'SEM_PARECER', label: 'Sem parecer' },
  { value: 'DEIXOU_DE_VALER', label: 'Com parecer que deixou de valer' },
  { value: 'VALE', label: 'Com parecer que vale' },
] as const;

function opcaoDoGrupo(grupo: GrupoDeCausasDto) {
  const causas = grupo.causas.map((causa) => causa.descricao).join('; ');
  return { value: grupo.grupo, label: `${causas} (${grupo.pendentes} de ${grupo.inscricoes})` };
}

@Component({
  selector: 'sel-filtros-do-parecer',
  standalone: true,
  imports: [ReactiveFormsModule, FilterBarComponent, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filtros-do-parecer.component.html',
})
export class FiltrosDoParecerComponent {
  readonly filtro = input.required<FiltroDosPareceres>();
  readonly grupos = input.required<readonly GrupoDeCausasDto[]>();
  readonly filtroMudou = output<Partial<FiltroDosPareceres>>();
  protected readonly sentidos = SENTIDOS;
  protected readonly situacoes = SITUACOES;
  protected readonly opcoesDeCausas = computed(() => this.grupos().map(opcaoDoGrupo));
  protected readonly sentido = new FormControl<SentidoDoParecerCodigo | ''>('', {
    nonNullable: true,
  });
  protected readonly situacao = new FormControl<FiltroPelaSituacaoDoParecerCodigo | ''>('', {
    nonNullable: true,
  });
  protected readonly causas = new FormControl('', { nonNullable: true });

  constructor() {
    effect(() => {
      const filtro = this.filtro();
      this.sentido.setValue(filtro.sentido ?? '');
      this.situacao.setValue(filtro.situacaoDoParecer ?? '');
      this.causas.setValue(filtro.grupoDeCausas ?? '');
    });
  }

  protected mudarSentido(): void {
    this.filtroMudou.emit({ sentido: this.sentido.value || null });
  }

  protected mudarSituacao(): void {
    this.filtroMudou.emit({ situacaoDoParecer: this.situacao.value || null });
  }

  protected mudarCausas(): void {
    this.filtroMudou.emit({ grupoDeCausas: this.causas.value || null });
  }
}
