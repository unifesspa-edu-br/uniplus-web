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
  reexameAbertoRequest,
  type LocalDaBancaDeAvaliacao,
  type ReexameAbertoDto,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import type { ResultadoDaAtualizacao } from '../../comum-das-bancas/atualizacao.component';
import type { RetiradaDoCadastro } from '../cadastro/cadastro-retirado.component';
import { mesmosDados } from '../cadastro/comparacao-do-cadastro';
import { NAO_ABRIU, retiradaPorFaltaDeAcesso } from './textos-do-reexame';

export interface ReexameAAbrir {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly recursoId: string;
}

/** A leitura do reexame aberto e a retirada dos dados quando a pessoa perde o acesso. */
@Injectable()
export class LeituraDoReexame {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly http = inject(HttpClient);
  private readonly pedido = signal<ReexameAAbrir | null>(null);
  private readonly retiradaPorRecusa = signal<RetiradaDoCadastro | null>(null);
  /** De que recurso é a leitura; nulo antes da primeira. */
  readonly emTela = this.pedido.asReadonly();

  private readonly leitura = useApiResource<ReexameAbertoDto>(() => {
    const pedido = this.pedido();
    // Retirado o reexame, a leitura deixa de existir, e com ela os dados.
    if (!pedido || this.retiradaPorRecusa()) return undefined;
    return reexameAbertoRequest(this.basePath, pedido.local, pedido.recursoId);
  });

  readonly reexame = this.leitura.data;
  readonly carregando = this.leitura.isLoading;
  readonly retirada = computed(
    () => this.retiradaPorRecusa() ?? retiradaPorFaltaDeAcesso(this.leitura.problem(), NAO_ABRIU),
  );
  readonly falha = computed(() =>
    this.retirada() ? null : textoDaFalhaDaLeitura(this.leitura, this.problemI18n),
  );

  abrir(pedido: ReexameAAbrir): void {
    this.retiradaPorRecusa.set(null);
    this.pedido.set(pedido);
  }

  async atualizar(): Promise<ResultadoDaAtualizacao> {
    const pedido = this.pedido();
    if (!pedido || !this.reexame() || this.carregando()) return 'falhou';
    const resposta = await this.consultar(pedido);
    if (this.pedido() !== pedido || this.retirada()) return 'retirado';
    return this.receberAtualizacao(pedido, resposta);
  }

  private receberAtualizacao(
    pedido: ReexameAAbrir,
    resposta: ApiResult<ReexameAbertoDto> | null,
  ): ResultadoDaAtualizacao {
    const retirada = resposta && !resposta.ok ? retiradaPorFaltaDeAcesso(resposta.problem) : null;
    if (retirada) {
      this.retirar(retirada);
      return 'retirado';
    }
    if (!resposta?.ok || resposta.data.recursoId !== pedido.recursoId) return 'falhou';
    const mudou = !mesmosDados(this.reexame(), resposta.data);
    this.leitura.aplicar(resposta);
    return mudou ? 'mudou' : 'igual';
  }

  retirar(retirada: RetiradaDoCadastro): void {
    this.leitura.descartar();
    this.retiradaPorRecusa.set(retirada);
  }

  /** Repete a leitura que falhou; `false` quando nenhuma recomeçou. */
  tentarDeNovo(): boolean {
    return this.leitura.reload();
  }

  private consultar({ local, recursoId }: ReexameAAbrir) {
    const { url, context } = reexameAbertoRequest(this.basePath, local, recursoId);
    const consulta = this.http.get<ApiResult<ReexameAbertoDto>>(url, { context });
    return firstValueFrom(consulta).catch(() => null);
  }
}
