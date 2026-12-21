import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import type {
  ConflitoDoRetornoDoInepDto,
  EscopoDaEdicaoDoEnem,
} from '@uniplus/shared-data/selecao';
import { identificacaoDaPessoa } from '../../inscricoes/identificacao-da-pessoa';
import { cursosEmOrdem, nomeDoCurso } from './conflito-do-retorno';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { QuadroDasLinhasComponent } from './quadro-das-linhas.component';

@Component({
  selector: 'sel-conflito-do-retorno',
  standalone: true,
  imports: [QuadroDasLinhasComponent, DecisaoDoCursoComponent],
  templateUrl: './conflito-do-retorno.component.html',
  styleUrl: './conflito-do-retorno.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConflitoDoRetornoComponent {
  readonly conflito = input.required<ConflitoDoRetornoDoInepDto>();
  readonly escopo = input.required<EscopoDaEdicaoDoEnem>();
  readonly podeResolver = input.required<boolean>();
  readonly prefixoDoId = input.required<string>();
  readonly fechar = output<void>();
  protected readonly cursos = computed(() => cursosEmOrdem(this.conflito()));
  protected readonly identificacao = computed(() =>
    identificacaoDaPessoa(this.conflito().candidato.nome, this.conflito().candidato.cpfMascarado),
  );
  protected readonly nomeDoCurso = nomeDoCurso;
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  focarTitulo(): void {
    this.titulo()?.nativeElement.focus();
  }
}
