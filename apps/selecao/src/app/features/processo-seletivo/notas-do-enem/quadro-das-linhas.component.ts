import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatarNumeroPtBr } from '@uniplus/shared-utils';
import {
  areasQueDiferem,
  linhaEstaEliminada,
  nomeDoCurso,
  resumoDoNumeroDoEnem,
  valorDaLinhaNoCurso,
  type CursoDoConflito,
  type LinhaDoConflito,
} from './conflito-do-retorno';
import { nomeCurtoDaArea } from './resultado-do-lote';

@Component({
  selector: 'sel-quadro-das-linhas',
  standalone: true,
  templateUrl: './quadro-das-linhas.component.html',
  styleUrl: './quadro-das-linhas.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuadroDasLinhasComponent {
  readonly linhas = input.required<readonly LinhaDoConflito[]>();
  readonly cursos = input.required<readonly CursoDoConflito[]>();
  readonly prefixoDoId = input.required<string>();
  protected readonly areas = computed(() => [
    ...new Set(this.linhas().flatMap((linha) => linha.notas.map((nota) => nota.areaCodigo))),
  ]);
  protected readonly diferencas = computed(() => areasQueDiferem(this.linhas()));
  protected readonly resumo = computed(() => resumoDoNumeroDoEnem(this.linhas()));
  protected readonly nomeDaArea = nomeCurtoDaArea;
  protected readonly nomeDoCurso = nomeDoCurso;
  protected readonly valorNoCurso = valorDaLinhaNoCurso;
  protected readonly eliminada = linhaEstaEliminada;
  protected readonly formatarNota = (valor: number) => formatarNumeroPtBr(valor, 20);
  protected notaDaArea(
    linha: LinhaDoConflito,
    area: string,
  ): LinhaDoConflito['notas'][number] | undefined {
    return linha.notas.find((nota) => nota.areaCodigo === area);
  }
}
