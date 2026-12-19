import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { FiltroDaApuracao } from '@uniplus/shared-data/selecao';
import { SelectComponent } from '@uniplus/shared-ui/components';
import { FILTRO_PADRAO_DAS_DECISOES, filtroEhPadrao } from './filtro-das-decisoes';
import { VocabulariosDosFiltrosDaDecisao } from './vocabularios-dos-filtros-da-decisao.service';

@Component({
  selector: 'sel-filtros-das-decisoes',
  standalone: true,
  imports: [ReactiveFormsModule, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filtros-das-decisoes.component.html',
})
export class FiltrosDasDecisoesComponent {
  readonly filtro = input.required<FiltroDaApuracao>();
  readonly erroDoNumero = input.required<string>();
  readonly filtroMudou = output<FiltroDaApuracao>();
  protected readonly vocabularios = inject(VocabulariosDosFiltrosDaDecisao);
  protected readonly padrao = FILTRO_PADRAO_DAS_DECISOES;
  protected readonly ehPadrao = filtroEhPadrao;
  protected readonly sugestao = new FormControl<NonNullable<FiltroDaApuracao['sugestao']> | ''>(
    '',
    { nonNullable: true },
  );
  protected readonly situacao = new FormControl<
    NonNullable<FiltroDaApuracao['situacaoDoParecer']> | ''
  >('', { nonNullable: true });

  constructor() {
    effect(() => {
      this.sugestao.setValue(this.filtro().sugestao ?? '', { emitEvent: false });
      this.situacao.setValue(this.filtro().situacaoDoParecer ?? '', { emitEvent: false });
    });
  }
  protected mudarSugestao(sugestao: typeof this.sugestao.value): void {
    this.filtroMudou.emit({ ...this.filtro(), sugestao: sugestao || null });
  }
  protected mudarSituacao(situacaoDoParecer: typeof this.situacao.value): void {
    this.filtroMudou.emit({ ...this.filtro(), situacaoDoParecer: situacaoDoParecer || null });
  }
  protected aplicarNumero(numero: string): void {
    this.filtroMudou.emit({ ...this.filtro(), numeroDaInscricao: numero.trim() || null });
  }
}
