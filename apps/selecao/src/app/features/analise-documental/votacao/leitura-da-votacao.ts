import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  votacaoDaBancaRequest,
  type VotacaoDto,
} from '@uniplus/shared-data/selecao';

import {
  NAO_ABRIU,
  retiradaPorFaltaDeAcesso,
  type CadastroAAbrir,
} from '../cadastro/leitura-do-cadastro';

/** A leitura da votação do cadastro em tela. */
@Injectable()
export class LeituraDaVotacao {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly pedido = signal<CadastroAAbrir | null>(null);

  private readonly leitura = useApiResource<VotacaoDto>(() => {
    const pedido = this.pedido();
    if (!pedido) return undefined;
    return votacaoDaBancaRequest(this.basePath, pedido.local, pedido.avaliacaoId);
  });

  readonly votacao = this.leitura.data;
  readonly carregando = this.leitura.isLoading;
  /** A recusa que tira o cadastro inteiro da tela; nulo nas demais. */
  readonly semAcesso = computed(() => retiradaPorFaltaDeAcesso(this.leitura.problem(), NAO_ABRIU));
  readonly falha = computed(() =>
    this.semAcesso() ? null : textoDaFalhaDaLeitura(this.leitura, this.problemI18n),
  );

  abrir(pedido: CadastroAAbrir): void {
    this.pedido.set(pedido);
  }

  /** A votação lida deixa de existir, e a que estiver em leitura é abandonada. */
  descartar(): void {
    this.leitura.descartar();
    this.pedido.set(null);
  }

  /** Uma leitura em curso é abandonada: pedida antes, ela pode não trazer o voto mais recente. */
  reler(): void {
    this.leitura.reler();
  }

  /** Repete a leitura que falhou; `false` quando nenhuma recomeçou. */
  tentarDeNovo(): boolean {
    return this.leitura.reload();
  }
}
