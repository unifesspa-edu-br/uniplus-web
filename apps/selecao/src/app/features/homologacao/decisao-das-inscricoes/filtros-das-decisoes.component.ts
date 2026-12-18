import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { FiltroDaApuracao } from '@uniplus/shared-data/selecao';
import { SelectComponent } from '@uniplus/shared-ui/components';
import {
  FILTRO_PADRAO_DAS_DECISOES,
  OPCOES_DE_SITUACAO_DO_PARECER,
  OPCOES_DE_SUGESTAO,
  filtroEhPadrao,
} from './filtro-das-decisoes';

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
  protected readonly sugestoes = OPCOES_DE_SUGESTAO;
  protected readonly situacoes = OPCOES_DE_SITUACAO_DO_PARECER;
  protected readonly padrao = FILTRO_PADRAO_DAS_DECISOES;
  protected readonly ehPadrao = filtroEhPadrao;
  protected readonly sugestao = new FormControl<FiltroDaApuracao['sugestao']>('todas', {
    nonNullable: true,
  });
  protected readonly situacao = new FormControl<FiltroDaApuracao['situacaoDoParecer']>(
    'sem-parecer',
    { nonNullable: true },
  );

  constructor() {
    effect(() => {
      this.sugestao.setValue(this.filtro().sugestao, { emitEvent: false });
      this.situacao.setValue(this.filtro().situacaoDoParecer, { emitEvent: false });
    });
  }

  protected mudarSugestao(sugestao: FiltroDaApuracao['sugestao']): void {
    this.filtroMudou.emit({ ...this.filtro(), sugestao });
  }
  protected mudarSituacao(situacaoDoParecer: FiltroDaApuracao['situacaoDoParecer']): void {
    this.filtroMudou.emit({ ...this.filtro(), situacaoDoParecer });
  }
  protected aplicarNumero(numero: string): void {
    this.filtroMudou.emit({ ...this.filtro(), numeroDaInscricao: numero.trim() || null });
  }
}
