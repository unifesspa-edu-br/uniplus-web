import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import { RegrasCatalogoApi, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { forkJoin, Subscription } from 'rxjs';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';
import {
  regrasDeDistribuicaoDoDocumento,
  modalidadesDoDocumento,
  type ReferenciaDeDistribuicao,
} from './conjunto-do-documento';

@Injectable()
export class RegrasDeDistribuicaoDoDocumento {
  private readonly api = inject(RegrasCatalogoApi);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly destroyRef = inject(DestroyRef);
  private leitura?: Subscription;
  private readonly conjunto = computed(
    () => {
      const documento = this.edicao.documento();
      return documento ? modalidadesDoDocumento(documento).sort() : [];
    },
    { equal: (a, b) => !versoesDiferentes(a, b) },
  );
  private readonly referencias = computed(
    () => {
      const documento = this.edicao.documento();
      return documento && modalidadesDoDocumento(documento).length
        ? regrasDeDistribuicaoDoDocumento(documento).sort(compararReferencias)
        : [];
    },
    { equal: (a, b) => !versoesDiferentes(a, b) },
  );
  readonly regras = signal<readonly RegraCatalogoDto[]>([]);
  readonly temOfertaAberta = computed(() =>
    this.regras().some((regra) => regra.modalidadesAdmitidas == null),
  );
  readonly situacao = signal<'carregando' | 'falhou' | 'pronta'>('carregando');

  constructor() {
    effect(() => {
      this.conjunto();
      const referencias = this.referencias();
      untracked(() => this.ler(referencias));
    });
  }

  tentarDeNovo(): void {
    this.ler(this.referencias());
  }

  private ler(referencias: readonly ReferenciaDeDistribuicao[]): void {
    this.leitura?.unsubscribe();
    this.regras.set([]);
    if (!referencias.length) {
      this.situacao.set('pronta');
      return;
    }
    this.situacao.set('carregando');
    this.iniciarLeitura(referencias);
  }

  private iniciarLeitura(referencias: readonly ReferenciaDeDistribuicao[]): void {
    this.leitura = forkJoin(
      referencias.map(({ codigo, versao }) => this.api.obterVersao(codigo, versao)),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultados) => this.guardar(resultados),
        error: () => this.situacao.set('falhou'),
      });
  }

  private guardar(resultados: ApiResult<RegraCatalogoDto>[]): void {
    if (resultados.some((resultado) => !isApiOk(resultado))) {
      this.situacao.set('falhou');
      return;
    }
    this.regras.set(
      resultados.flatMap((resultado) => (isApiOk(resultado) ? [resultado.data] : [])),
    );
    this.situacao.set('pronta');
  }
}

function compararReferencias(a: ReferenciaDeDistribuicao, b: ReferenciaDeDistribuicao): number {
  return a.codigo.localeCompare(b.codigo) || a.versao.localeCompare(b.versao);
}
