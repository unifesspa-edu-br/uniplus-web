import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { FiltroDosPareceres, SentidoDoParecerCodigo } from '@uniplus/shared-data/selecao';
import { pendentesDoSentido, sentidoDoFiltroInteiro, temAsMesmasCausas } from './alvo-do-parecer';
import type { LinhaDoParecer } from './linha-do-parecer';

export const ID_DAS_CAUSAS_DIFERENTES = 'parecer-com-causas-diferentes';

/** O mesmo parecer para várias inscrições: as desta página ou todas as do filtro. */
@Component({
  selector: 'sel-acoes-do-parecer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acoes-do-parecer.component.html',
  styleUrl: './acoes-do-parecer.component.css',
})
export class AcoesDoParecerComponent {
  readonly linhas = input.required<readonly LinhaDoParecer[]>();
  /** O identificador do texto que diz por que não é possível dar parecer agora; nulo quando é. */
  readonly impedimento = input.required<string | null>();
  /** As linhas ainda são as da página anterior enquanto a seguinte não chega. */
  readonly carregando = input.required<boolean>();
  readonly idDoEstado = input.required<string>();
  readonly filtro = input.required<FiltroDosPareceres>();
  readonly totalDoFiltro = input.required<number | null>();
  readonly pedir = output<SentidoDoParecerCodigo>();
  readonly pedirTodas = output<void>();
  protected readonly idDasCausas = ID_DAS_CAUSAS_DIFERENTES;
  protected readonly favoraveis = computed(
    () => pendentesDoSentido(this.linhas(), 'FAVORAVEL').length,
  );
  private readonly desfavoraveisDaPagina = computed(() =>
    pendentesDoSentido(this.linhas(), 'DESFAVORAVEL'),
  );
  protected readonly desfavoraveis = computed(() => this.desfavoraveisDaPagina().length);
  protected readonly causasDiferentes = computed(
    () => !temAsMesmasCausas(this.desfavoraveisDaPagina()),
  );
  protected readonly bloqueio = computed(
    () => this.impedimento() ?? (this.carregando() ? this.idDoEstado() : null),
  );
  protected readonly bloqueioDoDesfavoravel = computed(
    () => this.bloqueio() ?? (this.causasDiferentes() ? this.idDasCausas : null),
  );

  protected readonly sentidoDoFiltro = computed(() =>
    this.totalDoFiltro() ? sentidoDoFiltroInteiro(this.filtro()) : null,
  );
  protected readonly quantidadeDoFiltro = computed(() =>
    (this.totalDoFiltro() ?? 0).toLocaleString('pt-BR'),
  );

  protected pedirParecerEmTodas(): void {
    if (this.bloqueio() === null) this.pedirTodas.emit();
  }

  protected pedirParecer(sentido: SentidoDoParecerCodigo, bloqueio: string | null): void {
    if (bloqueio === null) this.pedir.emit(sentido);
  }
}
