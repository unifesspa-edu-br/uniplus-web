import { idempotencyKey } from '@uniplus/shared-core/idempotency';
import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { proximaChave, ProblemI18nService, type ApiResult } from '@uniplus/shared-core/http';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import type { AceitePendente, VersaoDoTermoPendente } from '../models/aceite-pendente.model';
import { AUTORIZACAO_BASE_PATH } from '../tokens/auth.tokens';
import { AtividadeDaPessoa } from './atividade-da-pessoa.service';
import { AuthService } from './auth.service';
import { desfechoDoAceite } from './desfecho-do-aceite';
import { envioDoAceite } from './envio-do-aceite';
import { leituraDasPendencias } from './leitura-das-pendencias';
import { pessoaDaSessao } from './pessoa-da-sessao';

export type EstadoDosAceites =
  | { readonly tipo: 'fechada' }
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'indisponivel'; readonly aviso?: string }
  | {
      readonly tipo: 'apresentando';
      readonly versao: VersaoDoTermoPendente;
      readonly perfis: readonly string[];
      readonly enviando: boolean;
      readonly aviso?: string;
      readonly falha?: string;
    };

@Injectable({ providedIn: 'root' })
export class AceitesPendentes {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly base = inject(AUTORIZACAO_BASE_PATH);
  private readonly atividade = inject(AtividadeDaPessoa);
  private readonly relogio = inject(RELOGIO);
  private readonly notificacoes = inject(NotificationService);
  private readonly i18n = inject(ProblemI18nService);
  private readonly pessoa = computed(() => pessoaDaSessao(this.auth.sessao()));
  private readonly _estado = signal<EstadoDosAceites>({ tipo: 'fechada' });
  private readonly _aceitesRegistrados = signal(0);
  readonly estado = this._estado.asReadonly();
  readonly aceitesRegistrados = this._aceitesRegistrados.asReadonly();
  private pessoaAtual: string | null = null;
  private dispensadoEm: number | null = null;
  private chave = idempotencyKey.create();
  private geracao = 0;
  private houveEnvio = false;

  constructor() {
    effect(() => {
      const pessoa = this.pessoa();
      untracked(() => this.sincronizarPessoa(pessoa));
    });
  }

  solicitar(): void {
    if (this.pessoaAtual !== this.pessoa()) this.sincronizarPessoa(this.pessoa(), false);
    if (this.estado().tipo !== 'fechada' || this.pessoaAtual === null) return;
    if (this.dispensadoEm !== null && !this.atividade.houveDesde(this.dispensadoEm)) return;
    void this.consultar(true);
  }

  reabrir(): void {
    if (this.pessoaAtual !== this.pessoa()) this.sincronizarPessoa(this.pessoa(), false);
    if (this.estado().tipo !== 'fechada' || this.pessoaAtual === null) return;
    this.dispensadoEm = null;
    void this.consultar(true);
  }

  tentarNovamente(): void {
    const estado = this.estado();
    if (estado.tipo === 'indisponivel') void this.consultar(true, estado.aviso);
  }

  continuarSemAsAcoesDoPerfil(): void {
    if (this.pessoaAtual !== this.pessoa()) {
      this.sincronizarPessoa(this.pessoa(), false);
      return;
    }
    const estado = this.estado();
    if (estado.tipo === 'apresentando' && estado.enviando) return;
    this.geracao++;
    this._estado.set({ tipo: 'fechada' });
    this.dispensadoEm = this.relogio().getTime() + 1;
  }

  aceitar(): void {
    if (this.pessoaAtual !== this.pessoa()) {
      this.sincronizarPessoa(this.pessoa(), false);
      return;
    }
    const estado = this.estado();
    if (estado.tipo !== 'apresentando' || estado.enviando) return;
    this.houveEnvio = true;
    this._estado.set({ ...estado, enviando: true, falha: undefined });
    void this.enviar(estado, this.geracao);
  }

  private sincronizarPessoa(pessoa: string | null, consultar = true): void {
    if (pessoa === this.pessoaAtual) return;
    this.pessoaAtual = pessoa;
    this.geracao++;
    this.dispensadoEm = null;
    this.houveEnvio = false;
    this.chave = idempotencyKey.create();
    this._aceitesRegistrados.set(0);
    this._estado.set({ tipo: 'fechada' });
    if (pessoa !== null && consultar) void this.consultar(false);
  }

  private async consultar(explicita: boolean, aviso?: string): Promise<void> {
    const pessoa = this.pessoaAtual;
    const geracao = ++this.geracao;
    if (explicita) this._estado.set({ tipo: 'carregando' });
    try {
      const resposta = await leituraDasPendencias(this.http, this.base);
      if (!this.respostaPertenceAPessoa(pessoa, geracao)) return;
      if (!resposta.ok) return this.falhouLeitura(explicita, aviso);
      this.apresentarPendencia(resposta.data[0], explicita, aviso);
    } catch {
      if (this.respostaPertenceAPessoa(pessoa, geracao)) this.falhouLeitura(explicita, aviso);
    }
  }

  private apresentarPendencia(
    pendencia: AceitePendente | undefined,
    explicita: boolean,
    aviso?: string,
  ): void {
    if (!pendencia) return this.semPendencia(explicita, !aviso);
    const { versao, perfis } = pendencia;
    this._estado.set({
      tipo: 'apresentando',
      versao,
      perfis: perfis.map((perfil) => perfil.nome),
      enviando: false,
      aviso,
    });
  }

  private falhouLeitura(explicita: boolean, aviso?: string): void {
    this._estado.set(explicita ? { tipo: 'indisponivel', aviso } : { tipo: 'fechada' });
  }

  private semPendencia(explicita: boolean, avisar: boolean): void {
    this._estado.set({ tipo: 'fechada' });
    if (this.houveEnvio || explicita) {
      this._aceitesRegistrados.update((valor) => valor + 1);
      this.chave = idempotencyKey.create();
    }
    this.houveEnvio = false;
    if (explicita && avisar)
      this.notificacoes.info('Nenhum termo aguarda seu aceite. Repita a ação.');
  }

  private async enviar(
    estado: Extract<EstadoDosAceites, { tipo: 'apresentando' }>,
    geracao: number,
  ): Promise<void> {
    const pessoa = this.pessoaAtual;
    try {
      const resposta = await envioDoAceite(this.http, this.base, estado.versao.id, this.chave);
      if (this.respostaPertenceAPessoa(pessoa, geracao)) this.aplicarDesfecho(resposta, estado);
    } catch {
      if (this.respostaPertenceAPessoa(pessoa, geracao)) this.falhaDeEnvio(estado);
    }
  }

  private respostaPertenceAPessoa(pessoa: string | null, geracao: number): boolean {
    return pessoa === this.pessoa() && geracao === this.geracao;
  }

  private aplicarDesfecho(
    resposta: ApiResult<unknown>,
    estado: Extract<EstadoDosAceites, { tipo: 'apresentando' }>,
  ): void {
    const desfecho = desfechoDoAceite(resposta);
    if (desfecho === 'aceito' || desfecho === 'registrado')
      return this.concluir(desfecho === 'registrado');
    if (desfecho === 'alterado') return this.termoAlterado();
    if (desfecho === 'recusado' && !resposta.ok) this.chave = proximaChave(this.chave, resposta);
    const falha = !resposta.ok
      ? resposta.problem.detail || this.i18n.mensagemDaFalha(resposta)
      : 'Não foi possível registrar o aceite. Tentar novamente.';
    this._estado.set({ ...estado, enviando: false, falha });
  }

  private termoAlterado(): void {
    this.chave = idempotencyKey.create();
    void this.consultar(true, 'Leia a versão atual antes de aceitar.');
  }

  private falhaDeEnvio(estado: Extract<EstadoDosAceites, { tipo: 'apresentando' }>): void {
    this._estado.set({
      ...estado,
      enviando: false,
      falha: 'Não foi possível registrar o aceite. Tentar novamente.',
    });
  }

  private concluir(jaRegistrado: boolean): void {
    this.houveEnvio = false;
    this._estado.set({ tipo: 'fechada' });
    this._aceitesRegistrados.update((valor) => valor + 1);
    this.chave = idempotencyKey.create();
    this.notificacoes.success(
      jaRegistrado
        ? 'Seu aceite já estava registrado.'
        : 'Termo aceito. Repita a ação, se for o caso.',
    );
  }
}
