import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { FiltroDaApuracao } from '@uniplus/shared-data/selecao';
import { SelectComponent } from '@uniplus/shared-ui/components';
import { MotivoDaIndisponibilidadeComponent } from '../../processo-seletivo/wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { FILTRO_PADRAO_DAS_DECISOES, filtroEhPadrao } from './filtro-das-decisoes';
import { VocabulariosDosFiltrosDaDecisao } from './vocabularios-dos-filtros-da-decisao.service';

@Component({
  selector: 'sel-filtros-das-decisoes',
  standalone: true,
  imports: [ReactiveFormsModule, SelectComponent, MotivoDaIndisponibilidadeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filtros-das-decisoes.component.html',
})
export class FiltrosDasDecisoesComponent {
  readonly filtro = input.required<FiltroDaApuracao>();
  readonly erroDoNumero = input.required<string>();
  readonly filtroMudou = output<Partial<FiltroDaApuracao>>();
  protected readonly vocabularios = inject(VocabulariosDosFiltrosDaDecisao);
  protected readonly textoSemFiltro = 'Os filtros já estão no estado inicial; não há o que limpar.';
  protected readonly padrao = FILTRO_PADRAO_DAS_DECISOES;
  protected readonly semFiltroALimpar = computed(() => filtroEhPadrao(this.filtro()));
  protected readonly idSemFiltroALimpar = 'sem-filtro-a-limpar';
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

  protected limpar(numero: HTMLInputElement): void {
    if (this.semFiltroALimpar()) return;
    numero.value = '';
    this.filtroMudou.emit(this.padrao);
  }
  protected mudarSugestao(sugestao: typeof this.sugestao.value): void {
    this.filtroMudou.emit({ sugestao: sugestao || null });
  }
  protected mudarSituacao(situacaoDoParecer: typeof this.situacao.value): void {
    this.filtroMudou.emit({ situacaoDoParecer: situacaoDoParecer || null });
  }
  protected aplicarNumero(numero: string): void {
    this.filtroMudou.emit({ numeroDaInscricao: numero.trim() || null });
  }
}
