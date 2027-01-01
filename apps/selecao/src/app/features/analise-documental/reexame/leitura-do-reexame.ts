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
import {
  respostaDaConsulta,
  type ConclusaoDaConsulta,
  type RespostaDaConsulta,
} from '../../comum-das-bancas/envio-conferido';
import type { RetiradaDoCadastro } from '../cadastro/cadastro-retirado.component';
import { mesmosDados } from '../cadastro/comparacao-do-cadastro';
import { ACESSO_TERMINOU, NAO_ABRIU, retiradaPorFaltaDeAcesso } from './textos-do-reexame';

export interface ReexameAAbrir {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly recursoId: string;
}

function mesmoPedido(atual: ReexameAAbrir | null, pedido: ReexameAAbrir): boolean {
  return !!atual && atual.recursoId === pedido.recursoId && mesmosDados(atual.local, pedido.local);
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

  private leituras = 0;
  /** Muda a cada resposta nova em tela: guarda-se o número, e não a resposta com os dados. */
  private readonly leituraEmTela = computed(() => {
    this.leitura.value();
    return ++this.leituras;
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

  /** O reexame foi registrado: lê de novo. */
  concluir(): void {
    this.reler();
  }

  /** Uma leitura em curso é abandonada: pedida antes, ela pode não trazer a mudança. */
  reler(): void {
    this.leitura.reler();
  }

  informarNaRetirada(mensagem: string): void {
    const atual = this.retirada();
    this.retirar({
      titulo: atual?.titulo ?? ACESSO_TERMINOU,
      mensagens: [...(atual?.mensagens ?? []), mensagem],
    });
  }

  /**
   * A permissão negada numa ação não diz se o acesso terminou: uma consulta à parte decide, sem
   * mexer no que está em tela. `true` quando a pessoa ainda lê o reexame.
   */
  async conferirAcesso(titulo?: string): Promise<boolean> {
    const pedido = this.pedido();
    if (!pedido) return false;
    const resposta = await this.consultar(pedido);
    if (this.pedido() !== pedido || this.retiradaPorRecusa()) return false;
    const recusa = resposta && !resposta.ok ? resposta.problem : null;
    const retirada = retiradaPorFaltaDeAcesso(recusa, titulo);
    if (retirada) this.retirar(retirada);
    return resposta?.ok === true;
  }

  /** A situação do reexame na API agora, para quem pediu; o que está em tela não muda. */
  async consultarSituacao(
    pedido: ReexameAAbrir,
    reconhecer: (reexame: ReexameAbertoDto) => ConclusaoDaConsulta,
  ): Promise<RespostaDaConsulta> {
    if (!mesmoPedido(this.pedido(), pedido)) return 'sem-consulta';
    const resposta = await this.consultar(pedido);
    if (!mesmoPedido(this.pedido(), pedido)) return 'sem-consulta';
    const retirada = resposta && !resposta.ok ? retiradaPorFaltaDeAcesso(resposta.problem) : null;
    if (retirada) {
      this.retirar(retirada);
      return 'sem-acesso';
    }
    return respostaDaConsulta(resposta, reconhecer);
  }

  async atualizar(): Promise<ResultadoDaAtualizacao> {
    const pedido = this.pedido();
    if (!pedido || !this.reexame() || this.carregando()) return 'falhou';
    const leitura = this.leituraEmTela();
    const resposta = await this.consultar(pedido);
    if (this.pedido() !== pedido || this.retirada()) return 'retirado';
    if (this.carregando() || leitura !== this.leituraEmTela()) return 'falhou';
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
