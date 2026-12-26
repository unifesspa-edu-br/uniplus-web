import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  STATUS_HTTP,
  textoDaFalhaDaLeitura,
  useApiResource,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  cadastroAbertoRequest,
  type CadastroAbertoDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { ehImpedimentoPorInscricao, ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import { CADASTRO_NAO_DISPONIVEL, INSCRITO } from '../../../acesso/textos-da-recusa';
import type {
  ConclusaoDaConsulta,
  RespostaDaConsulta,
} from '../../comum-das-bancas/envio-conferido';
import type { RetiradaDoCadastro } from './cadastro-retirado.component';

export interface CadastroAAbrir {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
}

export const NAO_ABRIU = 'Não foi possível abrir este cadastro';
const CADASTRO_SAIU = 'Este cadastro saiu da tela';
const ACESSO_TERMINOU = 'Seu acesso a este cadastro terminou';
const VOLTE = 'Volte aos cadastros da banca para continuar.';
const SEM_ACESSO = `Você não tem mais acesso a este cadastro. ${VOLTE}`;

/** O acesso terminou: a tela diz isso com o texto dela, e o que explicar o motivo vem abaixo. */
export function retiradaPorFimDoAcesso(
  titulo: string,
  explicacoes: readonly string[],
): RetiradaDoCadastro {
  return { titulo, mensagens: [SEM_ACESSO, ...explicacoes] };
}

/** O título de quando o cadastro sai da tela sem que um registro tenha sido recusado. */
export function tituloDaSaida(problema: ProblemDetails): string {
  return problema.status === STATUS_HTTP.SEM_PERMISSAO ? ACESSO_TERMINOU : CADASTRO_SAIU;
}

/** O 404 não diz se a pessoa já teve acesso, e a tela também não. */
function explicacaoDaFaltaDeAcesso(problema: ProblemDetails): string {
  if (ehImpedimentoPorInscricao(problema)) return INSCRITO;
  const naoEncontrado = problema.status === STATUS_HTTP.NAO_ENCONTRADO;
  return naoEncontrado ? `${CADASTRO_NAO_DISPONIVEL} ${VOLTE}` : SEM_ACESSO;
}

/** A recusa que diz que a pessoa não pode ver o cadastro; nulo nas demais. */
export function retiradaPorFaltaDeAcesso(
  problema: ProblemDetails | null,
  titulo?: string,
): RetiradaDoCadastro | null {
  if (!ehRecusaDeAcesso(problema)) return null;
  const mensagens = [explicacaoDaFaltaDeAcesso(problema)];
  return { titulo: titulo ?? tituloDaSaida(problema), mensagens };
}

/** A leitura do cadastro aberto, sua versão e a retirada dos dados quando ele deixa de ser da pessoa. */
@Injectable()
export class LeituraDoCadastro {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly http = inject(HttpClient);
  private readonly pedido = signal<CadastroAAbrir | null>(null);
  private readonly retiradaPorRecusa = signal<RetiradaDoCadastro | null>(null);
  private readonly acao = signal<{ readonly aviso: string } | null>(null);
  /** De que cadastro é a leitura; nulo antes da primeira. */
  readonly emTela = this.pedido.asReadonly();
  /** A última ação concluída sobre o cadastro em tela, para anunciar. */
  readonly acaoConcluida = this.acao.asReadonly();

  private readonly leitura = useApiResource<CadastroAbertoDto>(() => {
    const pedido = this.pedido();
    // Retirado o cadastro, a leitura deixa de existir, e com ela os dados.
    if (!pedido || this.retiradaPorRecusa()) return undefined;
    return cadastroAbertoRequest(this.basePath, pedido.local, pedido.avaliacaoId);
  });

  readonly cadastro = this.leitura.data;
  readonly carregando = this.leitura.isLoading;
  /** O `ETag` da leitura em tela; vazio quando a resposta não o trouxe. */
  readonly etag = computed(() => this.leitura.value()?.headers.get('ETag') ?? '');
  readonly retirada = computed(
    () => this.retiradaPorRecusa() ?? retiradaPorFaltaDeAcesso(this.leitura.problem(), NAO_ABRIU),
  );
  readonly falha = computed(() =>
    this.retirada() ? null : textoDaFalhaDaLeitura(this.leitura, this.problemI18n),
  );

  abrir(pedido: CadastroAAbrir): void {
    this.retiradaPorRecusa.set(null);
    this.acao.set(null);
    this.pedido.set(pedido);
  }

  /** Uma ação mudou o cadastro: avisa e lê de novo. */
  concluirAcao(aviso: string): void {
    this.acao.set({ aviso });
    this.reler();
  }

  /** O cadastro lido deixa de existir, e não é lido de novo até ser aberto outra vez. */
  retirar(retirada: RetiradaDoCadastro): void {
    this.leitura.descartar();
    this.retiradaPorRecusa.set(retirada);
  }

  /**
   * A permissão negada numa ação não diz se o acesso terminou: uma consulta à parte decide, sem
   * mexer no que está em tela. `true` quando a pessoa ainda lê o cadastro; sem resposta, fica tudo.
   */
  async conferirAcesso(titulo?: string): Promise<boolean> {
    const pedido = this.pedido();
    if (!pedido) return false;
    const resposta = await this.consultar(pedido);
    if (!resposta || this.pedido() !== pedido || this.retiradaPorRecusa()) return false;
    if (resposta.ok) return true;
    const retirada = retiradaPorFaltaDeAcesso(resposta.problem, titulo);
    if (retirada) this.retirar(retirada);
    return false;
  }

  /** A situação do cadastro na API agora, para quem pediu; o que está em tela não muda. */
  async consultarSituacao(
    pedido: CadastroAAbrir,
    reconhecer: (cadastro: CadastroAbertoDto) => ConclusaoDaConsulta,
  ): Promise<RespostaDaConsulta> {
    const resposta = await this.consultar(pedido);
    if (resposta?.ok) return reconhecer(resposta.data);
    return ehRecusaDeAcesso(resposta?.problem ?? null) ? 'sem-acesso' : 'sem-consulta';
  }

  /** O que se soube depois entra na retirada em tela; sem ela, o cadastro sai da tela com isso. */
  informarNaRetirada(mensagem: string): void {
    const atual = this.retirada();
    const titulo = atual?.titulo ?? ACESSO_TERMINOU;
    this.retirar({ titulo, mensagens: [...(atual?.mensagens ?? []), mensagem] });
  }

  /** Uma leitura em curso é abandonada: pedida antes, ela pode não trazer a mudança. */
  reler(): void {
    this.leitura.reler();
  }

  /** Repete a leitura que falhou; `false` quando nenhuma recomeçou. */
  tentarDeNovo(): boolean {
    return this.leitura.reload();
  }

  private consultar({ local, avaliacaoId }: CadastroAAbrir) {
    const { url, context } = cadastroAbertoRequest(this.basePath, local, avaliacaoId);
    const consulta = this.http.get<ApiResult<CadastroAbertoDto>>(url, { context });
    return firstValueFrom(consulta).catch(() => null);
  }
}
