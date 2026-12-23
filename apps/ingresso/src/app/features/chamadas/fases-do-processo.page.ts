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
import { EmptyStateComponent, PageHeaderComponent } from '@uniplus/shared-ui/components';
import { EstadoDaLeituraComponent } from './estado-da-leitura.component';
import { fasesComChamadas, lerProcesso, type FaseDoCronograma } from './fase-das-chamadas';
import { acompanharLeituraDaTela } from './leitura-da-tela';

function periodoDaFase(fase: FaseDoCronograma): string {
  const inicio = formatarDataBr(fase.cronograma?.inicio, 'datetime');
  const fim = formatarDataBr(fase.cronograma?.fim, 'datetime');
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
    <ui-page-header heading="Chamadas" [description]="processo.data()?.nome ?? ''" />
    <ing-estado-da-leitura [leitura]="leitura" naoEncontrada="Não encontramos este processo." />
    @if (leitura.situacao() === 'lida') {
      @if (fases().length === 0) {
        <ui-empty-state heading="Este processo não tem fase organizada em chamadas" />
      } @else if (fases().length > 1) {
        <ul>
          @for (fase of fases(); track fase.id) {
            <li>
              <a [routerLink]="[fase.chave]">{{ fase.codigo }}</a>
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

  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly processo = lerProcesso(this.processoId);
  protected readonly leitura = acompanharLeituraDaTela(this.processo, () =>
    this.elemento.nativeElement.querySelector('h1'),
  );
  protected readonly fases = computed(() => {
    const lido = this.processo.data();
    return lido ? fasesComChamadas(lido) : [];
  });
  protected readonly periodo = periodoDaFase;

  constructor() {
    effect(() => {
      const [unica, ...outras] = this.fases();
      if (!unica || outras.length > 0) return;
      void this.router.navigate([unica.chave], { relativeTo: this.rota, replaceUrl: true });
    });
  }
}
