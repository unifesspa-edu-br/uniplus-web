import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import type { JulgamentoDeRecursoParaABancaDto } from '@uniplus/shared-data/selecao';
import {
  AREAS,
  haAreaRepetida,
  novaNota,
  totalDeAreasPreenchidas,
  type LinhaDeNota,
  type NotasDaProposta,
} from './notas-da-proposta';

const notasDePessoasPresentes = new WeakMap<LinhaDeNota, string>();

@Component({
  selector: 'sel-editor-de-notas',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './editor-de-notas.component.html',
})
export class EditorDeNotasComponent {
  readonly linhas = input.required<NotasDaProposta>();
  readonly edicoes =
    input.required<NonNullable<JulgamentoDeRecursoParaABancaDto['edicoesDoEnemQueAceitamNota']>>();
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly linhasEnviadas = input<readonly LinhaDeNota[]>([]);
  /** Muda a cada tentativa de registrar, para os erros de preenchimento aparecerem. */
  readonly conferencias = input(0);
  protected readonly areas = AREAS;
  protected readonly repetida = haAreaRepetida;
  private readonly detector = inject(ChangeDetectorRef);
  private readonly acompanharLinhas = effect((aoLimpar) => {
    const inscricao = this.linhas().valueChanges.subscribe(() => this.detector.markForCheck());
    aoLimpar(() => inscricao.unsubscribe());
  });
  protected disponivel(codigo: string): boolean {
    return !codigo || this.edicoes().some((edicao) => edicao.codigo === codigo);
  }

  protected faltamAreas(codigo: string): boolean {
    if (!this.conferencias() || !codigo) return false;
    const edicao = this.edicoes().find((item) => item.codigo === codigo);
    return !!edicao?.exigeAsCincoAreas && totalDeAreasPreenchidas(this.linhas(), codigo) < 5;
  }
  private readonly injector = inject(Injector);
  private readonly adicionarBotao =
    viewChild.required<ElementRef<HTMLButtonElement>>('adicionarBotao');

  protected adicionar(): void {
    this.linhas().push(novaNota());
  }

  protected retirar(indice: number): void {
    this.linhas().removeAt(indice);
    afterNextRender(() => this.adicionarBotao().nativeElement.focus(), { injector: this.injector });
  }

  protected situacaoAlterada(indice: number): void {
    const linha = this.linhas().at(indice);
    if (linha.controls.situacao.value === 'AUSENTE') {
      notasDePessoasPresentes.set(linha, linha.controls.nota.value);
      linha.controls.nota.setValue('0');
    } else {
      linha.controls.nota.setValue(notasDePessoasPresentes.get(linha) ?? '');
      notasDePessoasPresentes.delete(linha);
    }
  }

  protected erros(indice: number, campo: string): readonly string[] {
    const posicao = this.linhasEnviadas().indexOf(this.linhas().at(indice));
    if (posicao < 0) return [];
    return this.recusas()
      .filter((recusa) => recusa.campo === `notas[${posicao}].${campo}`)
      .map((recusa) => recusa.mensagem);
  }
}
