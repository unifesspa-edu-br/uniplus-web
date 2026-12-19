import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  VocabulariosDaApuracaoApi,
  type FiltroDaApuracao,
  type SugestaoNaApuracao,
  type SituacaoDoParecerNaApuracao,
} from '@uniplus/shared-data/selecao';
import { SelectComponent, type UiSelectOption } from '@uniplus/shared-ui/components';
import { forkJoin } from 'rxjs';
import { FILTRO_PADRAO_DAS_DECISOES, filtroEhPadrao } from './filtro-das-decisoes';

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
  protected readonly sugestoes = signal<UiSelectOption[]>([]);
  protected readonly situacoes = signal<UiSelectOption[]>([]);
  protected readonly carregandoOpcoes = signal(true);
  protected readonly falha = signal(false);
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
    const api = inject(VocabulariosDaApuracaoApi);
    forkJoin([api.listarSugestoes(), api.listarSituacoesDoParecer()])
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (resultados) => this.receberOpcoes(resultados),
        error: () => this.registrarFalha(),
      });
    effect(() => {
      this.sugestao.setValue(this.filtro().sugestao ?? '', { emitEvent: false });
      this.situacao.setValue(this.filtro().situacaoDoParecer ?? '', { emitEvent: false });
    });
  }
  private receberOpcoes([sugestoes, situacoes]: [
    ApiResult<readonly SugestaoNaApuracao[]>,
    ApiResult<readonly SituacaoDoParecerNaApuracao[]>,
  ]): void {
    this.carregandoOpcoes.set(false);
    if (isApiOk(sugestoes)) this.sugestoes.set(sugestoes.data.map(opcaoParaSelect));
    if (isApiOk(situacoes)) this.situacoes.set(situacoes.data.map(opcaoParaSelect));
    this.falha.set(!isApiOk(sugestoes) || !isApiOk(situacoes));
  }
  private registrarFalha(): void {
    this.carregandoOpcoes.set(false);
    this.falha.set(true);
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
function opcaoParaSelect(opcao: { codigo: string; rotulo: string }): UiSelectOption {
  return { value: opcao.codigo, label: opcao.rotulo };
}
