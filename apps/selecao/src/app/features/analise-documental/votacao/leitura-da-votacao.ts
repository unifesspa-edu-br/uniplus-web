import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
  type ApiResult,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  votacaoDaBancaRequest,
  type VotacaoDto,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import {
  respostaDaConsulta,
  type ConclusaoDaConsulta,
  type RespostaDaConsulta,
} from '../../comum-das-bancas/envio-conferido';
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
  private readonly http = inject(HttpClient);
  private readonly pedido = signal<CadastroAAbrir | null>(null);

  private readonly leitura = useApiResource<VotacaoDto>(() => {
    const pedido = this.pedido();
    if (!pedido) return undefined;
    return votacaoDaBancaRequest(this.basePath, pedido.local, pedido.avaliacaoId);
  });

  /** O cadastro cuja votação está em tela; trocar de cadastro volta a nova tentativa ao início. */
  readonly registro = computed<string | null>(() => {
    const pedido = this.pedido();
    if (!pedido) return null;
    const { local, avaliacaoId } = pedido;
    return `${local.processoId}|${local.faseId}|${local.etapaId}|${local.bancaId}|${avaliacaoId}`;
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

  /** A situação da votação na API agora, para quem pediu; o que está em tela não muda. */
  async consultarSituacao(
    { local, avaliacaoId }: CadastroAAbrir,
    reconhecer: (votacao: VotacaoDto) => ConclusaoDaConsulta,
  ): Promise<RespostaDaConsulta> {
    const { url, context } = votacaoDaBancaRequest(this.basePath, local, avaliacaoId);
    const consulta = this.http.get<ApiResult<VotacaoDto>>(url, { context });
    const resposta = await firstValueFrom(consulta).catch(() => null);
    return respostaDaConsulta(resposta, reconhecer);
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
