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

/**
 * As decisões que o recurso contesta. As que já constam do recurso enviado só aparecem, porque não podem
 * ser retiradas; as outras são marcadas pela pessoa. Uma recusa nova recebe o foco.
 */
@Component({
  selector: 'ptl-decisoes-do-recurso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './decisoes-do-recurso.component.html',
  styleUrl: './decisoes-do-recurso.component.css',
})
export class DecisoesDoRecursoComponent {
  private readonly injector = inject(Injector);
  private readonly avisoDaRecusa = viewChild<ElementRef<HTMLElement>>('avisoDaRecusa');

  readonly jaContestadas = input.required<readonly DecisaoContestavelDto[]>();
  readonly marcaveis = input.required<readonly DecisaoContestavelDto[]>();
  readonly marcadas = input.required<readonly DecisaoContestadaDto[]>();
  readonly recusas = input<readonly string[]>([]);
  readonly bloqueadas = input(false);
  readonly marcadasChange = output<readonly DecisaoContestadaDto[]>();

  protected readonly opcoes = computed(() =>
    this.marcaveis().map((contestavel) => ({
      ...contestavel,
      marcada: this.marcadas().some((d) => conteudoIgualSemOrdemDeChaves(d, contestavel.decisao)),
    })),
  );

  constructor() {
    effect(() => {
      if (this.recusas().length === 0) return;
      afterNextRender(() => this.avisoDaRecusa()?.nativeElement.focus(), {
        injector: this.injector,
      });
    });
  }

  protected alternar(decisao: DecisaoContestadaDto, evento: Event): void {
    const outras = this.marcadas().filter((d) => !conteudoIgualSemOrdemDeChaves(d, decisao));
    const marcada = (evento.target as HTMLInputElement).checked;
    this.marcadasChange.emit(marcada ? [...outras, decisao] : outras);
  }
}
