import { Injectable, signal, computed } from '@angular/core';
import Keycloak from 'keycloak-js';
import { PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS } from '@uniplus/shared-utils';
import { AuthConfig } from '../models/auth-config.model';
import { UserProfile } from '../models/user.model';
import { UniPlusTokenClaims } from '../models/token-claims.model';
import {
  describeInitError,
  opcoesDoInit,
  perfilDosClaims,
  toKeycloakConfig,
} from './dados-do-cliente-de-login';
import {
  lerPrazoDaCredencial,
  lerPrazoDoAcesso,
  type PrazoDaCredencial,
  type PrazoDoAcesso,
} from '../models/prazo-da-credencial';
import {
  urlDeRetornoParaEntrarDeNovo,
  urlSemOParametroDeEntrarDeNovo,
} from './retorno-para-entrar-de-novo';
import {
  aguardarRespostaDaRenovacao,
  renovarAcessoEmClienteNovo,
  type RespostaDaTentativa,
  type ResultadoDaRenovacao,
} from './renovacao-em-cliente-novo';
export type { ResultadoDaRenovacao } from './renovacao-em-cliente-novo';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private keycloak: Keycloak | null = null;
  private configDeLogin: AuthConfig | null = null;
  /** Clientes com uma chamada de renovação ainda sem resposta; a fila deles segue presa. */
  private readonly clientesEsperandoResposta = new WeakSet<Keycloak>();
  private readonly _authenticated = signal(false);
  private readonly _userProfile = signal<UserProfile | null>(null);
  private readonly _initError = signal<string | null>(null);
  private readonly _renovacoesDoToken = signal(0);
  private readonly _sessaoEncerrada = signal(false);
  private readonly _prazoDaCredencial = signal<PrazoDaCredencial | null>(null);
  private readonly _prazoDoAcesso = signal<PrazoDoAcesso | null>(null);
  private periodoMaximoEmSegundos = 0;

  /**
   * Promessa de renovação em andamento, compartilhada entre chamadas concorrentes: o realm não
   * troca a credencial de renovação a cada uso, e a promessa única evita idas repetidas ao
   * provedor e conta cada renovação uma só vez em `sessao`.
   */
  private refreshInFlight: Promise<ResultadoDaRenovacao> | null = null;
  /** Quantas tentativas já começaram. */
  private tentativasIniciadas = 0;
  /** Tentativas ainda sem resposta, com o instante em que o prazo delas vence. */
  private readonly tentativasEmCurso = new Map<number, number>();
  /** Maior identificador de tentativa que já recebeu resposta do provedor. */
  private maiorRespondida = 0;

  readonly authenticated = this._authenticated.asReadonly();
  readonly userProfile = this._userProfile.asReadonly();
  /**
   * Verdadeiro quando o provedor encerrou a sessão e o acesso não pode mais ser renovado. A
   * pessoa continua identificada em `userProfile` até entrar de novo.
   */
  readonly sessaoEncerrada = this._sessaoEncerrada.asReadonly();
  /**
   * Até quando a credencial de renovação vale, lido do que o provedor informou; `null` sem sessão
   * ou quando a credencial não traz os instantes.
   */
  readonly prazoDaCredencial = this._prazoDaCredencial.asReadonly();
  /**
   * Quando o acesso atual foi emitido e quando vence, lido do que o provedor informou; `null` sem
   * sessão. É daqui que a renovação antecipada tira a hora de agir.
   */
  readonly prazoDoAcesso = this._prazoDoAcesso.asReadonly();
  /**
   * Identifica a sessão corrente: muda no login, na troca de usuário e a cada renovação do token,
   * e vira `null` sem sessão. Quem guarda estado derivado da sessão reage a este sinal.
   */
  readonly sessao = computed(() =>
    this._authenticated() ? `${this._userProfile()?.id ?? ''}:${this._renovacoesDoToken()}` : null,
  );
  /**
   * Mensagem de erro quando `init()` falha (ex.: provedor OIDC indisponível).
   * `null` indica init bem-sucedido ou ainda não executado. Consumida
   * por componentes de shell para exibir fallback ao usuário.
   */
  readonly initError = this._initError.asReadonly();

  /**
   * Inicializa o cliente OIDC via adapter Keycloak. NUNCA lança — falhas são capturadas e
   * expostas via `initError()`, permitindo que o bootstrap da app
   * prossiga mesmo com o provedor de autenticação indisponível.
   * Nessa situação o app entra em modo "não autenticado"
   * e o shell pode exibir um banner de fallback.
   */
  async init(config: AuthConfig): Promise<boolean> {
    this._initError.set(null);
    try {
      const keycloak = this.criarCliente(config);
      const authenticated = await keycloak.init(opcoesDoInit());
      this._authenticated.set(authenticated);
      this.atualizarPrazos();
      if (authenticated) await this.loadProfile();
      await this.concluirEntrarDeNovo(authenticated);
      return authenticated;
    } catch (error) {
      this.registrarFalhaDoInit(error);
      return false;
    }
  }

  private criarCliente(config: AuthConfig): Keycloak {
    const keycloak = this.createKeycloak(config);
    this.keycloak = keycloak;
    this.configDeLogin = config;
    this.periodoMaximoEmSegundos = config.periodoMaximoDaSessaoEmSegundos;
    return keycloak;
  }

  private registrarFalhaDoInit(error: unknown): void {
    this.keycloak = null;
    this._authenticated.set(false);
    this._userProfile.set(null);
    this._initError.set(describeInitError(error));
  }

  /**
   * Com a rota de volta, o login retorna a ela, resolvida contra `document.baseURI` como no
   * logout; sem ela, o keycloak-js volta à URL atual, que durante uma navegação bloqueada ainda é
   * a de origem.
   */
  async login(rotaDeVolta?: string): Promise<void> {
    await this.keycloak?.login(
      rotaDeVolta
        ? { redirectUri: new URL(rotaDeVolta.replace(/^\//, ''), document.baseURI).href }
        : undefined,
    );
  }

  /**
   * Encerra a sessão no provedor para a pessoa começar outra, e a devolve à rota com o parâmetro
   * que a partida da aplicação lê. Pedir nova autenticação com a sessão viva mantém a mesma sessão
   * e o mesmo fim de período; só o encerramento a recomeça.
   */
  async encerrarParaEntrarDeNovo(rotaDeVolta: string): Promise<void> {
    await this.keycloak?.logout({
      redirectUri: urlDeRetornoParaEntrarDeNovo(rotaDeVolta, document.baseURI),
    });
  }

  /**
   * Na volta de `encerrarParaEntrarDeNovo`, sem sessão leva ao login, já sem o parâmetro; com
   * sessão (outra aplicação entrou primeiro) só o retira da URL. Retira-o da entrada atual do
   * histórico antes, para voltar a ela não repetir o login.
   */
  private async concluirEntrarDeNovo(authenticated: boolean): Promise<void> {
    const semOParametro = urlSemOParametroDeEntrarDeNovo(window.location.href);
    if (semOParametro === null) return;
    window.history.replaceState(window.history.state, '', semOParametro);
    if (!authenticated) await this.keycloak?.login({ redirectUri: semOParametro });
  }

  /**
   * Abre a atualização de perfil do provedor (ação iniciada pela aplicação), onde o titular edita o
   * que o realm permite, como o nome social. Ao concluir, o provedor devolve o usuário à página de
   * origem e o `init` troca o código por tokens novos, de onde `loadProfile` repopula o usuário sem
   * novo login.
   */
  async atualizarPerfil(): Promise<void> {
    await this.keycloak?.login({ action: 'UPDATE_PROFILE' });
  }

  /**
   * Redireciona de volta ao mount point do app (`document.baseURI`), não à
   * origem do domínio. Sob subpath (`/portal`, `/selecao`,
   * `/ingresso`, PathPrefix sem StripPrefix),
   * `window.location.origin` aponta pra raiz do host, que não
   * tem rota própria e cai no 404 do Traefik. Mesma resolução relativa já
   * usada em `silentCheckSsoRedirectUri` (init acima) — preserva a raiz em
   * standalone-compact/lab, onde `document.baseURI` já é a própria origem.
   */
  async logout(): Promise<void> {
    await this.keycloak?.logout({ redirectUri: document.baseURI });
  }

  getToken(): string | undefined {
    return this.keycloak?.token;
  }

  /**
   * Indica se o access token atual está expirado (ou expirará em menos
   * de `minValidity` segundos). Retorna `true` quando não há cliente OIDC
   * inicializado ou o cliente está sem acesso — a biblioteca apaga as
   * credenciais quando o provedor recusa a renovação —, o que o interceptor
   * trata como "sem token".
   */
  isTokenExpired(minValidity = 30): boolean {
    if (!this.keycloak?.token) return true;
    return this.keycloak.isTokenExpired(minValidity);
  }

  /**
   * Renova o token de acesso de forma serializada: chamadas concorrentes compartilham a mesma
   * promessa e recebem o mesmo resultado, no mesmo instante.
   *
   * A espera termina em `'sem-resposta'` se o provedor não responder dentro do prazo. Nesse caso a
   * fila do cliente fica presa, e a chamada seguinte cria outro cliente de login para sair dela.
   * Sem tentativa em curso dentro do prazo, a sessão é dada por encerrada quando o cliente em uso
   * perdeu a credencial de renovação — o que o cliente faz quando o provedor recusa a renovação com
   * 400 — ou quando a tentativa mais recente a responder foi recusada sem a credencial dela. A
   * regra é reavaliada quando uma tentativa responde e quando o prazo de uma vence. Qualquer outra
   * falha (rede, indisponibilidade) é passageira: a pessoa continua autenticada e a próxima chamada
   * tenta de novo.
   */
  async refreshToken(minValidity = 30): Promise<ResultadoDaRenovacao> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = this.runRefresh(minValidity).finally(() => {
      this.refreshInFlight = null;
    });

    return this.refreshInFlight;
  }

  /** Marca a sessão como encerrada e a pessoa como não autenticada, uma única vez. */
  encerrarSessao(): void {
    if (this._sessaoEncerrada()) return;
    this._authenticated.set(false);
    this._sessaoEncerrada.set(true);
    this._prazoDaCredencial.set(null);
    this._prazoDoAcesso.set(null);
  }

  private registrarRenovacao(): void {
    this._renovacoesDoToken.update((total) => total + 1);
    this.atualizarPrazos();
  }

  private atualizarPrazos(): void {
    const keycloak = this.keycloak;
    if (!keycloak || this._sessaoEncerrada()) return;
    this._prazoDoAcesso.set(lerPrazoDoAcesso(keycloak.tokenParsed, keycloak.timeSkew ?? 0));
    this._prazoDaCredencial.set(
      lerPrazoDaCredencial(
        keycloak.refreshTokenParsed,
        keycloak.idTokenParsed?.auth_time,
        keycloak.timeSkew ?? 0,
        this.periodoMaximoEmSegundos,
      ),
    );
  }

  private runRefresh(minValidity: number): Promise<ResultadoDaRenovacao> {
    const atual = this.keycloak;
    if (atual === null) return Promise.resolve('nao-renovado');
    const promessa = this.iniciarTentativa(atual, minValidity);
    const id = this.tentativasIniciadas;
    return aguardarRespostaDaRenovacao(promessa, () => this.aoVencerPrazo(id));
  }

  private iniciarTentativa(atual: Keycloak, minValidity: number): Promise<ResultadoDaRenovacao> {
    const config = this.configDeLogin;
    const novo = config !== null && this.clientesEsperandoResposta.has(atual);
    const cliente = novo ? this.createKeycloak(config) : atual;
    const tentativa = this.abrirTentativa(cliente, novo);
    return novo
      ? this.renovarComClienteNovo(cliente, atual, tentativa)
      : this.renovarComClienteAtual(cliente, minValidity, tentativa);
  }

  private abrirTentativa(cliente: Keycloak, ehClienteNovo: boolean): TentativaDeRenovacao {
    const tentativa: TentativaDeRenovacao = {
      id: ++this.tentativasIniciadas,
      cliente,
      renovacoesAntes: this._renovacoesDoToken(),
      ehClienteNovo,
      venceEm: Date.now() + PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS,
    };
    this.clientesEsperandoResposta.add(cliente);
    this.tentativasEmCurso.set(tentativa.id, tentativa.venceEm);
    return tentativa;
  }

  private renovarComClienteAtual(
    cliente: Keycloak,
    minValidity: number,
    tentativa: TentativaDeRenovacao,
  ): Promise<ResultadoDaRenovacao> {
    const resposta = (renovou: boolean): RespostaDaTentativa =>
      renovou ? 'renovou' : 'nao-renovou';
    return cliente.updateToken(minValidity).then(
      (renovou) => this.concluirTentativa(tentativa, resposta(renovou)),
      () => this.concluirTentativa(tentativa, 'recusou'),
    );
  }

  private renovarComClienteNovo(
    novo: Keycloak,
    atual: Keycloak,
    tentativa: TentativaDeRenovacao,
  ): Promise<ResultadoDaRenovacao> {
    return renovarAcessoEmClienteNovo(novo, atual).then(
      () => this.concluirTentativa(tentativa, 'renovou'),
      () => this.concluirTentativa(tentativa, 'recusou'),
    );
  }

  private concluirTentativa(
    tentativa: TentativaDeRenovacao,
    resposta: RespostaDaTentativa,
  ): ResultadoDaRenovacao {
    this.clientesEsperandoResposta.delete(tentativa.cliente);
    this.tentativasEmCurso.delete(tentativa.id);
    this.maiorRespondida = Math.max(this.maiorRespondida, tentativa.id);
    if (this._sessaoEncerrada()) return 'nao-renovado';
    if (this._renovacoesDoToken() !== tentativa.renovacoesAntes) return 'nao-renovado';
    if (resposta === 'renovou') return this.adotarRenovacao(tentativa);
    if (this.deveEncerrarSessao(tentativa, resposta)) this.encerrarSessao();
    return 'nao-renovado';
  }

  private aoVencerPrazo(id: number): void {
    this.tentativasEmCurso.delete(id);
    if (this.deveEncerrarSessao()) this.encerrarSessao();
  }

  /**
   * Sem tentativa em curso dentro do prazo, a sessão termina quando o cliente em uso perdeu a
   * credencial de renovação, ou quando a tentativa mais recente a responder foi recusada sem a
   * credencial dela.
   */
  private deveEncerrarSessao(
    tentativa?: TentativaDeRenovacao,
    resposta?: RespostaDaTentativa,
  ): boolean {
    if (this.temTentativaEmCurso()) return false;
    if (!this.keycloak?.refreshToken) return true;
    if (resposta !== 'recusou' || tentativa === undefined) return false;
    return tentativa.id === this.maiorRespondida && !tentativa.cliente.refreshToken;
  }

  private temTentativaEmCurso(): boolean {
    const agora = Date.now();
    return [...this.tentativasEmCurso.values()].some((venceEm) => venceEm > agora);
  }

  private adotarRenovacao(tentativa: TentativaDeRenovacao): ResultadoDaRenovacao {
    if (tentativa.ehClienteNovo) this.keycloak = tentativa.cliente;
    this.registrarRenovacao();
    return 'renovado';
  }

  /**
   * @internal Ponto de extensão para testes — substituído por spies
   * que retornam duplos de Keycloak com `init()` estubado.
   */
  protected createKeycloak(config: AuthConfig): Keycloak {
    const keycloakConfig = toKeycloakConfig(config);
    return new Keycloak({
      url: keycloakConfig.url,
      realm: keycloakConfig.realm,
      clientId: keycloakConfig.clientId,
    });
  }

  /** @internal Acesso somente para testes — expõe a promise em voo. */
  _getRefreshInFlight(): Promise<ResultadoDaRenovacao> | null {
    return this.refreshInFlight;
  }

  /**
   * Popula o perfil lendo direto do access token OIDC parseado
   * (`keycloak.tokenParsed`). Todos os claims necessários vêm via
   * scope `uniplus-profile` + protocol mappers configurados no realm,
   * então não é preciso chamar `loadUserProfile()` — que bateria no
   * endpoint `/account` (client separado, com CORS e permissões
   * próprias) e falharia sem configuração extra.
   */
  private async loadProfile(): Promise<void> {
    if (!this.keycloak?.authenticated) return;

    const claims = this.keycloak.tokenParsed as UniPlusTokenClaims | undefined;
    if (!claims) return;

    this._userProfile.set(perfilDosClaims(claims, this.keycloak.subject));
  }
}

interface TentativaDeRenovacao {
  readonly id: number;
  readonly cliente: Keycloak;
  readonly renovacoesAntes: number;
  readonly ehClienteNovo: boolean;
  readonly venceEm: number;
}
