import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { ApiResult } from '@uniplus/shared-core/http';
import { aguardarRecarga } from '../../shared/foco';
import { AssinantesStore } from './assinantes.store';
import { OpcaoDeUnidade } from './unidades-dos-perfis';

/**
 * O indicador único das escritas do cadastro: enquanto uma corre, ou a lista é relida, outra não
 * parte, e a escrita seguinte já vale sobre a versão nova.
 */
@Injectable()
export class EscritaDosAssinantes {
  private readonly store = inject(AssinantesStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly emCurso = signal(false);
  /** Guardada no início: a unidade pode sair dos perfis antes de a resposta chegar. */
  private origem: OpcaoDeUnidade | null = null;
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.falha() !== null),
  );

  readonly escrevendo = this.emCurso.asReadonly();
  readonly gravando = computed(() => this.emCurso() || this.recarga.aguardando());
  /** O desfecho da última escrita, dito na página quando o formulário já fechou. */
  readonly anuncio = signal('');

  executar<T>(
    operacao: Observable<ApiResult<T>>,
    aoConcluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.anuncio.set('');
    this.emCurso.set(true);
    const unidadeId = this.store.unidadeId();
    this.origem = this.store.unidades().find((unidade) => unidade.id === unidadeId) ?? null;
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      aoConcluir(result);
      this.emCurso.set(false);
    });
  }

  /** A unidade da última escrita ainda é a que está na tela. */
  naUnidadeDeOrigem(): boolean {
    return this.store.unidadeId() === (this.origem?.id ?? null);
  }

  /** O texto do aviso do desfecho: visto com outra unidade na tela, ele diz a qual se refere. */
  aviso(texto: string): string {
    if (this.naUnidadeDeOrigem() || this.origem === null) return texto;
    const frase = texto.replace(/^\p{Lu}(?=[\p{Ll}\s])/u, (letra) => letra.toLowerCase());
    return `Unidade ${this.origem.sigla}: ${frase}`;
  }

  /** A escrita de uma unidade que já saiu da tela não relê a outra nem anuncia nela. */
  relerLista(anuncio: string): void {
    if (!this.naUnidadeDeOrigem()) return;
    this.anuncio.set(anuncio);
    this.recarga.iniciar();
    this.store.recarregar();
  }
}
