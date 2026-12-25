import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FilterBarComponent, SelectComponent } from '@uniplus/shared-ui/components';

import type { CampoDeFiltro, FiltroEmUso } from './campos-de-filtro';
import { MAXIMO_DA_BUSCA, MINIMO_DA_BUSCA, type FiltrosComBusca } from './filtros-com-busca';

/** A busca, os campos de filtro recebidos e os filtros em uso, que se retiram um a um. */
@Component({
  selector: 'sel-barra-de-filtros',
  standalone: true,
  imports: [FilterBarComponent, FormsModule, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barra-de-filtros.component.html',
  styleUrl: './barra-de-filtros.component.css',
})
export class BarraDeFiltrosComponent<Campo extends string> {
  readonly filtros = input.required<FiltrosComBusca<Campo>>();
  readonly campos = input.required<readonly CampoDeFiltro<Campo>[]>();
  readonly emUso = input.required<readonly FiltroEmUso<Campo>[]>();
  readonly rotulo = input.required<string>();
  /** Todos os filtros foram retirados: o botão some, e quem usa a tela precisa de outro lugar. */
  readonly limpou = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly maximoDaBusca = MAXIMO_DA_BUSCA;
  protected readonly textoDoMinimo = `Digite ao menos ${MINIMO_DA_BUSCA} caracteres para buscar.`;
  protected readonly buscaCurta = computed(() => {
    const letras = this.filtros().digitada().trim().length;
    return letras > 0 && letras < MINIMO_DA_BUSCA;
  });

  protected retirar({ campo }: FiltroEmUso<Campo>, posicao: number): void {
    if (campo === 'busca') this.filtros().digitada.set('');
    else this.filtros().definir(campo, null);
    this.focarDepoisDeRetirar(posicao);
  }

  protected limpar(): void {
    this.filtros().limpar();
    this.limpou.emit();
  }

  /** A etiqueta que tomou o lugar da retirada; sem nenhuma, a busca. */
  private focarDepoisDeRetirar(posicao: number): void {
    const focar = () => {
      const etiquetas = this.host.nativeElement.querySelectorAll<HTMLElement>('.filter-chip');
      const destino = etiquetas[Math.min(posicao, etiquetas.length - 1)];
      (destino ?? this.host.nativeElement.querySelector<HTMLElement>('input'))?.focus();
    };
    afterNextRender(focar, { injector: this.injector });
  }
}
