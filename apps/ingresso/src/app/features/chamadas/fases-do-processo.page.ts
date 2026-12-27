import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { formatarDataBr } from '@uniplus/shared-utils';
import {
  EmptyStateComponent,
  PageHeaderComponent,
  EstadoDaLeituraComponent,
} from '@uniplus/shared-ui/components';
import {
  SEM_PROCESSO_PUBLICADO,
  lerProcessoPublicado,
  type FaseDasChamadas,
} from './fase-das-chamadas';

const TITULO_PADRAO = 'Chamadas';

function periodoDaFase(fase: FaseDasChamadas): string {
  const inicio = formatarDataBr(fase.inicio, 'datetime');
  const fim = formatarDataBr(fase.fim, 'datetime');
  return inicio && fim ? `de ${inicio} a ${fim}, horário de Belém` : 'sem período declarado';
}

/** Leva à única fase em chamadas do processo; com mais de uma, deixa escolher. */
@Component({
  selector: 'ing-fases-do-processo',
  standalone: true,
  imports: [RouterLink, EmptyStateComponent, EstadoDaLeituraComponent, PageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p><a routerLink="..">Voltar aos processos</a></p>
    <ui-page-header [heading]="titulo()" [description]="processo()?.nome ?? ''" />
    <ui-estado-da-leitura
      [leitura]="leitura"
      [naoEncontrada]="semProcesso.titulo"
      [detalheNaoEncontrada]="semProcesso.detalhe"
    />
    @if (leitura.situacao() === 'lida') {
      @if (fases().length === 0) {
        <ui-empty-state heading="Este processo não tem fase organizada em chamadas" />
      } @else if (fases().length > 1) {
        <ul>
          @for (fase of fases(); track fase.id) {
            <li>
              <a [routerLink]="[fase.chave]">{{ fase.nome }}</a>
              — {{ periodo(fase) }}
            </li>
          }
        </ul>
      }
    }
  `,
})
export class FasesDoProcessoPage {
  readonly processoId = input.required<string>();
  readonly titulo = input(TITULO_PADRAO, {
    transform: (valor: string | undefined) => valor ?? TITULO_PADRAO,
  });

  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly lido = lerProcessoPublicado(this.processoId, () =>
    this.elemento.nativeElement.querySelector('h1'),
  );
  protected readonly leitura = this.lido.leitura;
  protected readonly processo = this.lido.processo;
  protected readonly fases = computed(() => this.processo()?.fases ?? []);
  protected readonly periodo = periodoDaFase;
  protected readonly semProcesso = SEM_PROCESSO_PUBLICADO;

  constructor() {
    effect(() => {
      const [unica, ...outras] = this.fases();
      if (!unica || outras.length > 0) return;
      void this.router.navigate([unica.chave], { relativeTo: this.rota, replaceUrl: true });
    });
  }
}
