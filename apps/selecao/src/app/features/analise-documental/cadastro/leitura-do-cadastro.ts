import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  cadastroAbertoRequest,
  type CadastroAbertoDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';

import { ehImpedimentoPorInscricao, ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import type { RetiradaDoCadastro } from './cadastro-retirado.component';

export interface CadastroAAbrir {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
}

export const NAO_ABRIU = 'Não foi possível abrir este cadastro';
export const CADASTRO_SAIU = 'Este cadastro saiu da tela';
const INSCRITO = 'Quem tem inscrição no processo seletivo não atua na análise dos cadastros dele.';
const SEM_ACESSO = 'Ele não foi encontrado ou você não tem acesso a ele. Volte à lista da banca.';

/** A recusa que diz que a pessoa não pode mais ver o cadastro; nulo nas demais. */
export function retiradaPorFaltaDeAcesso(
  problema: ProblemDetails | null,
  titulo: string,
): RetiradaDoCadastro | null {
  if (!ehRecusaDeAcesso(problema)) return null;
  const mensagem = ehImpedimentoPorInscricao(problema) ? INSCRITO : SEM_ACESSO;
  return { titulo, mensagens: [mensagem] };
}

/** A leitura do cadastro aberto, sua versão e a retirada dos dados quando ele deixa de ser da pessoa. */
@Injectable()
export class LeituraDoCadastro {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly pedido = signal<CadastroAAbrir | null>(null);
  private readonly retiradaPorRecusa = signal<RetiradaDoCadastro | null>(null);
  private readonly acao = signal<{ readonly aviso: string } | null>(null);
  /** De que cadastro é a leitura; nulo antes da primeira. */
  readonly emTela = this.pedido.asReadonly();
  /** A última ação concluída sobre o cadastro em tela, para anunciar. */
  readonly acaoConcluida = this.acao.asReadonly();
  /** O cadastro retirado por recusa de uma ação sobre ele, não pela leitura. */
  readonly retiradaPorAcao = this.retiradaPorRecusa.asReadonly();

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

  retirar(retirada: RetiradaDoCadastro): void {
    this.retiradaPorRecusa.set(retirada);
  }

  /** Uma leitura em curso é abandonada: pedida antes, ela pode não trazer a mudança. */
  reler(): void {
    this.leitura.reler();
  }

  /** Repete a leitura que falhou; `false` quando nenhuma recomeçou. */
  tentarDeNovo(): boolean {
    return this.leitura.reload();
  }
}
