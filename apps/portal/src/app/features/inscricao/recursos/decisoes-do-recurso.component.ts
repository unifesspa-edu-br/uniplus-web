import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { DecisaoContestadaDto, DecisaoContestavelDto } from '@uniplus/shared-data/selecao';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

@Component({
  selector: 'ptl-decisoes-do-recurso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './decisoes-do-recurso.component.html',
  styleUrl: './decisoes-do-recurso.component.css',
})
export class DecisoesDoRecursoComponent {
  private readonly injector = inject(Injector);
  private readonly resumo = viewChild<ElementRef<HTMLElement>>('resumo');

  readonly jaContestadas = input.required<readonly DecisaoContestavelDto[]>();
  readonly marcaveis = input.required<readonly DecisaoContestavelDto[]>();
  readonly marcadas = input.required<readonly DecisaoContestadaDto[]>();
  readonly recusas = input<readonly string[]>([]);
  readonly bloqueadas = input(false);
  readonly marcadasChange = output<readonly DecisaoContestadaDto[]>();

  protected readonly opcoes = computed(() =>
    this.marcaveis().map((opcao) => ({
      ...opcao,
      marcada: this.marcadas().some((d) => conteudoIgualSemOrdemDeChaves(d, opcao.decisao)),
    })),
  );

  constructor() {
    effect(() => {
      if (this.recusas().length === 0) return;
      afterNextRender(() => this.resumo()?.nativeElement.focus(), { injector: this.injector });
    });
  }

  protected alternar(decisao: DecisaoContestadaDto, evento: Event): void {
    const outras = this.marcadas().filter((d) => !conteudoIgualSemOrdemDeChaves(d, decisao));
    const marcada = (evento.target as HTMLInputElement).checked;
    this.marcadasChange.emit(marcada ? [...outras, decisao] : outras);
  }
}
