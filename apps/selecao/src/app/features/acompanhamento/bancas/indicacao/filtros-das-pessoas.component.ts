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
import type { ResumoDasConvocacoesDto } from '@uniplus/shared-data/selecao';
import { FilterBarComponent, SelectComponent } from '@uniplus/shared-ui/components';

import { camposDosFiltros, filtrosEmUso, type FiltroEmUso } from './campos-dos-filtros';
import { MAXIMO_DA_BUSCA, MINIMO_DA_BUSCA, type FiltrosDaRelacao } from './filtros-da-relacao';

/** A busca, um campo para cada filtro que tem opção e os filtros em uso, que se retiram um a um. */
@Component({
  selector: 'sel-filtros-das-pessoas',
  standalone: true,
  imports: [FilterBarComponent, FormsModule, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filtros-das-pessoas.component.html',
  styleUrl: './indicacao.css',
})
export class FiltrosDasPessoasComponent {
  readonly filtros = input.required<FiltrosDaRelacao>();
  readonly resumo = input.required<ResumoDasConvocacoesDto | null>();
  /** Todos os filtros foram retirados: o botão some, e quem usa a tela precisa de outro lugar. */
  readonly limpou = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly maximoDaBusca = MAXIMO_DA_BUSCA;
  protected readonly textoDoMinimo = `Digite ao menos ${MINIMO_DA_BUSCA} caracteres para buscar.`;
  protected readonly campos = computed(() => camposDosFiltros(this.resumo()));
  protected readonly emUso = computed(() => filtrosEmUso(this.filtros(), this.resumo()));
  protected readonly buscaCurta = computed(() => {
    const letras = this.filtros().digitada().trim().length;
    return letras > 0 && letras < MINIMO_DA_BUSCA;
  });

  protected retirar({ campo }: FiltroEmUso, posicao: number): void {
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
