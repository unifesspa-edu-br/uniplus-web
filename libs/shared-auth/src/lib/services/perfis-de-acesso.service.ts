import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { catchError, firstValueFrom, map, of } from 'rxjs';
import { ProblemI18nService, type ApiResult } from '@uniplus/shared-core/http';
import {
  rotuloDoPerfil,
  type PerfilConcedido,
  type RespostaDoPerfil,
} from '../models/perfil-concedido.model';
import { PROFILE_BASE_PATH } from '../tokens/auth.tokens';
import { AuthService } from './auth.service';
import { AceitesPendentes } from './aceites-pendentes.service';
import { ehFalhaPassageira } from './falha-passageira';
import { pessoaDaSessao } from './pessoa-da-sessao';

export type EstadoDosPerfis = 'pendente' | 'carregando' | 'carregada' | 'indisponivel';

type FalhaDaConsulta = { readonly falha: string; readonly passageira: boolean };
type ResultadoDaConsulta = RespostaDoPerfil | FalhaDaConsulta | null;

/** Maior atraso que `setTimeout` aceita; acima disso ele dispara na hora. */
const ATRASO_MAXIMO_MS = 2_147_483_647;

/**
 * Os perfis de acesso vigentes da pessoa logada, para mostrar no cabeçalho, na barra lateral e em
 * Meu perfil. É texto de interface: a API decide o acesso a cada requisição.
 *
 * Carrega por sessão e recarrega quando ela muda (login, troca de pessoa, renovação do token).
 * Na troca de pessoa e sem sessão, a lista fica vazia: nunca sobra perfil de outra pessoa. Na
 * recarga da mesma pessoa, uma queda da conexão ou do servidor mantém a lista que ela já tinha até
 * a próxima carga que der certo; a recusa da API e a falha da primeira carga deixam a lista vazia.
 * A ordem é a que a API devolve.
 *
 * Da resposta de `/api/profile/me` o serviço guarda só os perfis: `recarregar` devolve a resposta
 * inteira a quem pediu (Meu perfil), que decide o que fazer com nome, e-mail e CPF.
 */
@Injectable({ providedIn: 'root' })
export class PerfisDeAcessoService {
  private readonly i18n = inject(ProblemI18nService);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly aceites = inject(AceitesPendentes);
  private readonly basePath = inject(PROFILE_BASE_PATH);

  private readonly _concedidos = signal<readonly PerfilConcedido[]>([]);
  private readonly _mensagemDaFalha = signal<string | null>(null);
  readonly mensagemDaFalha = this._mensagemDaFalha.asReadonly();
  private readonly _estado = signal<EstadoDosPerfis>('pendente');
  private readonly agora = signal(Date.now());

  private sessaoSincronizada: string | null = null;
  private geracao = 0;
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  readonly estado = this._estado.asReadonly();
  /** Só as concessões ainda dentro do prazo: a que vence durante a sessão some sem esperar a recarga. */
  readonly perfis = computed(() =>
    this._concedidos().filter((perfil) => estaVigente(perfil, this.agora())),
  );
  readonly rotulos = computed(() => this.perfis().map(rotuloDoPerfil));

  constructor() {
    effect(() => {
      const sessao = this.auth.sessao();
      untracked(() => this.sincronizar(sessao));
    });
    effect(() => {
      if (this.aceites.aceitesRegistrados() > 0) untracked(() => void this.recarregar());
    });
    inject(DestroyRef).onDestroy(() => this.cancelarTemporizador());
  }

  /**
   * Consulta de novo os perfis da sessão atual e devolve a resposta inteira, ou `null` quando a
   * consulta falha (ou não há sessão). A consulta é uma só: quem precisa dos demais dados da
   * resposta os recebe aqui, sem uma segunda requisição.
   */
  async recarregar(): Promise<RespostaDoPerfil | null> {
    const sessao = untracked(() => this.auth.sessao());
    if (sessao === null) return null;
    // Com os perfis da pessoa já carregados, a lista atual segue visível até a resposta chegar.
    if (untracked(this._estado) !== 'carregada') this._estado.set('carregando');
    return this.carregar(sessao, ++this.geracao);
  }

  private sincronizar(sessao: string | null): void {
    if (sessao === this.sessaoSincronizada) return;

    const pessoaAnterior = pessoaDaSessao(this.sessaoSincronizada);
    this.sessaoSincronizada = sessao;
    const geracao = ++this.geracao;

    if (sessao === null) {
      this.limpar('pendente');
      return;
    }
    if (pessoaDaSessao(sessao) !== pessoaAnterior) this.limpar('carregando');
    void this.carregar(sessao, geracao);
  }

  private async carregar(sessao: string, geracao: number): Promise<RespostaDoPerfil | null> {
    const resposta = await this.consultar();
    // Uma consulta mais nova (ou outra sessão) já assumiu: o estado não é mais deste resultado.
    // A resposta só chega a quem pediu se ainda for da mesma pessoa; nunca os dados de quem saiu.
    const atual = untracked(() => this.auth.sessao());
    if (geracao !== this.geracao || sessao !== atual) {
      return pessoaDaSessao(sessao) === pessoaDaSessao(atual) &&
        resposta !== null &&
        !('falha' in resposta)
        ? resposta
        : null;
    }
    return this.aplicar(resposta);
  }

  private consultar(): Promise<ResultadoDaConsulta> {
    return firstValueFrom(
      this.http.get<ApiResult<RespostaDoPerfil>>(`${this.basePath}/api/profile/me`).pipe(
        map((resultado) => this.interpretarResposta(resultado)),
        catchError((erro: unknown) => {
          return of({ falha: this.i18n.mensagemDaFalha(erro), passageira: false });
        }),
      ),
      { defaultValue: null },
    );
  }

  private interpretarResposta(resultado: ApiResult<RespostaDoPerfil>): ResultadoDaConsulta {
    if (resultado.ok) return resultado.data;
    return {
      falha: this.i18n.mensagemDaFalha(resultado),
      passageira: ehFalhaPassageira(resultado),
    };
  }

  private aplicar(resposta: ResultadoDaConsulta): RespostaDoPerfil | null {
    if (resposta === null || 'falha' in resposta) {
      this._mensagemDaFalha.set(resposta?.falha ?? this.i18n.semResposta().title);
      if (resposta?.passageira && this._estado() === 'carregada') return null;
      this.limpar('indisponivel');
      return null;
    }
    this._mensagemDaFalha.set(null);
    this.agora.set(Date.now());
    // A API sempre envia a lista; a ausência é tratada como "sem perfil" para não quebrar a tela.
    this._concedidos.set(resposta.perfis ?? []);
    this._estado.set('carregada');
    this.agendarVencimento();
    return resposta;
  }

  /** Reavalia a vigência no instante em que a próxima concessão com prazo vence. */
  private agendarVencimento(): void {
    this.cancelarTemporizador();
    const agora = Date.now();
    const proximo = proximoVencimento(this._concedidos(), agora);
    if (proximo === undefined) return;

    this.temporizador = setTimeout(
      () => {
        this.agora.set(Date.now());
        this.agendarVencimento();
      },
      Math.min(proximo - agora, ATRASO_MAXIMO_MS),
    );
  }

  private cancelarTemporizador(): void {
    if (this.temporizador !== null) clearTimeout(this.temporizador);
    this.temporizador = null;
  }

  private limpar(estado: EstadoDosPerfis): void {
    this.cancelarTemporizador();
    if (estado !== 'indisponivel') this._mensagemDaFalha.set(null);
    this._concedidos.set([]);
    this._estado.set(estado);
  }
}

/** O instante em que a próxima concessão com prazo vence, depois de `agora`; nulo-prazo não vence. */
function proximoVencimento(perfis: readonly PerfilConcedido[], agora: number): number | undefined {
  return perfis
    .map((perfil) => (perfil.validaAte === null ? NaN : Date.parse(perfil.validaAte)))
    .filter((instante) => instante > agora)
    .sort((a, b) => a - b)[0];
}

function estaVigente(perfil: PerfilConcedido, agora: number): boolean {
  if (perfil.validaAte === null) return true;
  const limite = Date.parse(perfil.validaAte);
  return Number.isNaN(limite) || limite > agora;
}
