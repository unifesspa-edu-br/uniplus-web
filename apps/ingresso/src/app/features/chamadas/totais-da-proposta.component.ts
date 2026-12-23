import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { CursoDaPropostaDto, PropostaDaChamadaDto } from '@uniplus/shared-data/ingresso';

function totalDoCurso(curso: CursoDaPropostaDto): number {
  return curso.convocados.reduce((total, modalidade) => total + modalidade.quantidade, 0);
}

/** Vagas e convocados de cada curso na chamada proposta. Nenhuma pessoa aparece. */
@Component({
  selector: 'ing-totais-da-proposta',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './totais-da-proposta.component.html',
})
export class TotaisDaPropostaComponent {
  readonly proposta = input.required<PropostaDaChamadaDto>();
  /** A conta pode ver as pessoas convocadas. */
  readonly podeConferir = input(false);
  /** O curso cuja lista está aberta. */
  readonly aberto = input<string | null>(null);
  readonly conferir = output<string>();

  protected readonly linhas = computed(() =>
    this.proposta().cursos.map((curso) => ({ ...curso, total: totalDoCurso(curso) })),
  );
}
