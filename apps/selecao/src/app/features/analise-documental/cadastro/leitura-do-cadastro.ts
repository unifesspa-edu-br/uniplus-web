import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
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
import {
  respostaDaConsulta,
  type ConclusaoDaConsulta,
  type RespostaDaConsulta,
} from '../../comum-das-bancas/envio-conferido';
import type { RetiradaDoCadastro } from './cadastro-retirado.component';
import { ArquivosVistos } from './arquivos-vistos';
import { mesmosDados } from './comparacao-do-cadastro';
import { documentosDoCadastro } from './documento-do-cadastro';
import type { ResultadoDaAtualizacao } from '../../comum-das-bancas/atualizacao.component';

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

/** A última ação concluída: o que anunciar e para onde o foco vai. */
export interface AcaoConcluida {
  readonly aviso: string;
  readonly foco: 'aviso' | 'parecer';
}

/** A leitura do cadastro aberto, sua versão e a retirada dos dados quando ele deixa de ser da pessoa. */
@Injectable()
export class LeituraDoCadastro {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly http = inject(HttpClient);
  private readonly pedido = signal<CadastroAAbrir | null>(null);
  private readonly retiradaPorRecusa = signal<RetiradaDoCadastro | null>(null);
  private readonly acao = signal<AcaoConcluida | null>(null);
  private readonly confirmacao = signal<CadastroAAbrir | null>(null);
  private readonly esperas = signal<readonly ((lido: boolean) => void)[]>([]);
  private readonly arquivos = new ArquivosVistos();
  readonly documentosComArquivosAlterados = this.arquivos.alterados;
  /** A leitura que estava em tela quando uma confirmação de acesso falhou. */
  private readonly semConfirmacao = signal<{ readonly naLeitura: number } | null>(null);
  private conferencias = 0;
  private leituras = 0;
  private gravacaoAtual: () => number | null = () => 0;
  private aoAtualizar: (cadastro: CadastroAbertoDto, etag: string) => void = () => undefined;
  private pausarGravacao: (() => { envioEmCurso: Promise<unknown>; terminar(): void }) | undefined;
  /** Muda a cada resposta nova em tela: guarda-se o número, e não a resposta com os dados. */
  private readonly leituraEmTela = computed(() => {
    this.leitura.value();
    return ++this.leituras;
  });
  /**
   * Uma ação foi negada, e a consulta que diria se o acesso terminou não respondeu. Deixa de valer
   * quando uma consulta ou uma nova leitura responde.
   */
  readonly acessoNaoConfirmado = computed(() => {
    const falha = this.semConfirmacao();
    return falha !== null && falha.naLeitura === this.leituraEmTela();
  });
  /** De que cadastro é a leitura; nulo antes da primeira. */
  readonly emTela = this.pedido.asReadonly();
  /** A última ação concluída sobre o cadastro em tela, para anunciar. */
  readonly acaoConcluida = this.acao.asReadonly();
  readonly acessoConfirmado = this.confirmacao.asReadonly();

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

  acompanharGravacao(
    atual: () => number | null,
    sincronizar: (cadastro: CadastroAbertoDto, etag: string) => void,
    pausar?: () => { envioEmCurso: Promise<unknown>; terminar(): void },
  ): void {
    this.gravacaoAtual = atual;
    this.aoAtualizar = sincronizar;
    this.pausarGravacao = pausar;
  }

  async atualizar(): Promise<ResultadoDaAtualizacao> {
    const pedido = this.pedido();
    if (!pedido || !this.cadastro() || this.carregando()) return 'falhou';
    if (!this.pausarGravacao) return this.consultarAtualizacao(pedido);
    const pausa = this.pausarGravacao();
    try {
      await pausa.envioEmCurso;
      if (this.pedido() !== pedido || this.retirada()) return 'retirado';
      return await this.consultarAtualizacao(pedido);
    } finally {
      pausa.terminar();
    }
  }

  private async consultarAtualizacao(pedido: CadastroAAbrir): Promise<ResultadoDaAtualizacao> {
    const leitura = this.leituraEmTela();
    const gravacao = this.gravacaoAtual();
    if (!this.cadastro() || gravacao === null || this.carregando()) return 'falhou';
    const resposta = await this.consultar(pedido);
    if (this.pedido() !== pedido) return 'retirado';
    if (this.retirada()) return 'retirado';
    if (this.carregando() || leitura !== this.leituraEmTela()) return 'falhou';
    if (gravacao !== this.gravacaoAtual()) return 'falhou';
    return this.receberAtualizacao(resposta);
  }

  private receberAtualizacao(
    resposta: ApiResult<CadastroAbertoDto> | null,
  ): ResultadoDaAtualizacao {
    const retirada = resposta && !resposta.ok ? retiradaPorFaltaDeAcesso(resposta.problem) : null;
    if (retirada) {
      this.retirar(retirada);
      return 'retirado';
    }
    if (!resposta?.ok) return 'falhou';
    const mudou = !mesmosDados(this.cadastro(), resposta.data);
    this.arquivos.comparar(documentosDoCadastro(resposta.data));
    this.leitura.aplicar(resposta);
    this.aoAtualizar(resposta.data, resposta.headers.get('ETag') ?? '');
    return mudou ? 'mudou' : 'igual';
  }

  constructor() {
    effect(() => {
      const cadastro = this.cadastro();
      if (cadastro) untracked(() => this.arquivos.comparar(documentosDoCadastro(cadastro)));
    });
    effect(() => {
      const esperas = this.esperas();
      if (this.carregando() || esperas.length === 0) return;
      const lido = this.cadastro() !== null;
      untracked(() => this.esperas.set([]));
      esperas.forEach((responder) => responder(lido));
    });
  }

  abrir(pedido: CadastroAAbrir): void {
    this.arquivos.limpar();
    this.retiradaPorRecusa.set(null);
    this.acao.set(null);
    this.semConfirmacao.set(null);
    this.pedido.set(pedido);
  }

  /** Uma ação mudou o cadastro: avisa e lê de novo. */
  concluirAcao(aviso: string, foco: AcaoConcluida['foco'] = 'aviso'): void {
    this.acao.set({ aviso, foco });
    this.reler();
  }

  /** Anuncia o que se concluiu sem mudar o cadastro, e por isso sem ler de novo. */
  avisar(aviso: string): void {
    this.acao.set({ aviso, foco: 'aviso' });
  }

  /** O cadastro lido deixa de existir, e não é lido de novo até ser aberto outra vez. */
  retirar(retirada: RetiradaDoCadastro): void {
    this.arquivos.limpar();
    this.leitura.descartar();
    this.semConfirmacao.set(null);
    this.acao.set(null);
    this.retiradaPorRecusa.set(retirada);
  }

  /**
   * A permissão negada numa ação não diz se o acesso terminou: uma consulta à parte decide, sem
   * mexer no que está em tela. `true` quando a pessoa ainda lê o cadastro; quando a consulta
   * falha, fica tudo, e `acessoNaoConfirmado` passa a dizer que não houve confirmação.
   */
  async conferirAcesso(titulo?: string): Promise<boolean> {
    const pedido = this.pedido();
    if (!pedido) return false;
    const vez = ++this.conferencias;
    const naLeitura = this.leituraEmTela();
    const resposta = await this.consultar(pedido);
    if (this.pedido() !== pedido || this.retiradaPorRecusa()) return false;
    const recusa = resposta && !resposta.ok ? resposta.problem : null;
    const retirada = retiradaPorFaltaDeAcesso(recusa, titulo);
    if (retirada) this.retirar(retirada);
    else if (vez === this.conferencias)
      this.anotarConfirmacao(resposta?.ok === true, naLeitura, pedido);
    return resposta?.ok === true;
  }

  /** Só a consulta mais recente diz se o acesso ficou confirmado. */
  private anotarConfirmacao(confirmado: boolean, naLeitura: number, pedido: CadastroAAbrir): void {
    this.semConfirmacao.set(confirmado ? null : { naLeitura });
    if (confirmado) this.confirmacao.set({ ...pedido });
    // O aviso de uma ação anterior não fica ao lado do de acesso não confirmado.
    if (!confirmado) this.acao.set(null);
  }

  /** A situação do cadastro na API agora, para quem pediu; o que está em tela não muda. */
  async consultarSituacao(
    pedido: CadastroAAbrir,
    reconhecer: (cadastro: CadastroAbertoDto) => ConclusaoDaConsulta,
  ): Promise<RespostaDaConsulta> {
    return respostaDaConsulta(await this.consultar(pedido), reconhecer);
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

  /** Lê de novo e responde, ao fim, se o cadastro foi lido. */
  relerEEsperar(): Promise<boolean> {
    return new Promise((responder) => {
      this.esperas.update((esperas) => [...esperas, responder]);
      this.reler();
    });
  }
}
