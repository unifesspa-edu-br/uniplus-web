import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatarNumeroPtBr } from '@uniplus/shared-utils';
import {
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
  protected readonly resumo = computed(() => resumoDoNumeroDoEnem(this.linhas()));
  protected readonly nomeDaArea = nomeCurtoDaArea;
  protected readonly nomeDoCurso = nomeDoCurso;
  protected readonly valorNoCurso = valorDaLinhaNoCurso;
  protected readonly eliminada = linhaEstaEliminada;
  protected readonly formatarNota = (valor: number) => formatarNumeroPtBr(valor, 20);
  protected descricao(linha: LinhaDoConflito, valor: (item: LinhaDoConflito) => unknown): string {
    return this.descreverIguais(linha, (item) => valor(item) === valor(linha));
  }
  private descreverIguais(
    linha: LinhaDoConflito,
    igual: (item: LinhaDoConflito) => boolean,
  ): string {
    const linhas = this.linhas();
    const iguais = linhas.filter((item) => item !== linha && igual(item));
    if (iguais.length === linhas.length - 1) return '';
    if (!iguais.length) return linhas.length === 2 ? 'difere da outra linha' : 'difere das demais';
    const numeros = iguais.map((item) => item.numeroDaLinha).join(' e ');
    return iguais.length === 1 ? `igual à linha ${numeros}` : `igual às linhas ${numeros}`;
  }
  protected descricaoNota(linha: LinhaDoConflito, area: string): string {
    return this.descricao(linha, (item) => JSON.stringify(this.notaDaArea(item, area) ?? null));
  }
  protected descricaoInscricao(linha: LinhaDoConflito): string {
    return this.descreverIguais(linha, (item) =>
      linha.mesmoNumeroDoEnemQue.includes(item.numeroDaLinha),
    );
  }
  protected descricaoMedia(linha: LinhaDoConflito, curso: CursoDoConflito): string {
    return this.descricao(linha, (item) => this.valorNoCurso(curso, item.numeroDaLinha));
  }
  protected notaDaArea(
    linha: LinhaDoConflito,
    area: string,
  ): LinhaDoConflito['notas'][number] | undefined {
    return linha.notas.find((nota) => nota.areaCodigo === area);
  }
}
