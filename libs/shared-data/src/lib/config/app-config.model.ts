/**
 * Configuração resolvida em runtime via `/assets/runtime-config.json`
 * (ADR-0021). A mesma imagem Docker é promovida entre ambientes; só o
 * ConfigMap montado pelo Kubernetes muda o conteúdo deste arquivo.
 *
 * Não embute URL de API/provedor OIDC no bundle (ADR-0020 do publish:
 * imagem única por app).
 */
export interface OidcRuntimeConfig {
  readonly issuerUrl: string;
  readonly clientId: string;
  /** Quantos segundos antes de vencer o acesso é renovado; obrigatório e maior que zero. */
  readonly antecedenciaDaRenovacaoEmSegundos: number;
  /** Período máximo da sessão no provedor, o mesmo valor do realm; obrigatório e maior que zero. */
  readonly periodoMaximoDaSessaoEmSegundos: number;
}

export interface AppConfig {
  readonly apiUrl: string;
  /**
   * Origin do backend geo, quando genuinamente separado do `apiUrl` (ex.:
   * HML, onde `geo-api` é um deployable próprio, host distinto). Opcional:
   * ausente cai no `apiUrl` (dev local, onde um único gateway proxeia
   * `uniplus-api` e `geo-api` sob a mesma origin).
   */
  readonly geoApiUrl?: string;
  /**
   * Origin do app web da Configuração, para os links que levam de outro app a um cadastro dela
   * (ex.: o passo da fórmula do Seleção aponta o cadastro de Peso por Área). Opcional: ausente,
   * ou em branco, cai em `/configuracao` — o que só vale na topologia em que os apps dividem o
   * mesmo host sob prefixo (HML). Ambiente com um host por app precisa declarar; em dev local,
   * onde cada app tem porta própria, o runtime-config do app declara.
   */
  readonly configuracaoWebUrl?: string;
  /**
   * Origin do app web do Portal para links públicos. Opcional: ausente ou em branco cai em
   * `/portal` no host compartilhado; ambientes com host ou porta próprios devem declará-la.
   */
  readonly portalWebUrl?: string;
  /**
   * Origin do app web do Ingresso, para levar da Seleção às chamadas. Opcional: ausente ou em branco
   * cai em `/ingresso` no host compartilhado; ambientes com host ou porta próprios devem declará-la.
   */
  readonly ingressoWebUrl?: string;
  readonly oidc: OidcRuntimeConfig;
}

/** Prefixo do app da Configuração quando os apps web dividem o mesmo host. */
const CAMINHO_PADRAO_DO_APP_CONFIGURACAO = '/configuracao';

/**
 * Onde o app web da Configuração é servido, sem barra final: `configuracaoWebUrl` quando o
 * ambiente declara um valor, senão o prefixo compartilhado (`/configuracao`). Texto em branco, ou
 * só barras, conta como ausente — o link sairia relativo à raiz do app de origem, e não ao da
 * Configuração. Aceita `null` para quem lê o sinal da configuração antes de ela carregar, como
 * os testes de componente.
 */
export function resolveConfiguracaoWebUrl(cfg: AppConfig | null): string {
  return normalizarWebUrl(cfg?.configuracaoWebUrl, CAMINHO_PADRAO_DO_APP_CONFIGURACAO);
}

/** Onde o Portal é servido, sem barra final; ausente, em branco ou só barras cai em `/portal`. */
export function resolvePortalWebUrl(cfg: AppConfig | null): string {
  return normalizarWebUrl(cfg?.portalWebUrl, '/portal');
}

/** Onde o Ingresso é servido, sem barra final; ausente, em branco ou só barras cai em `/ingresso`. */
export function resolveIngressoWebUrl(cfg: AppConfig | null): string {
  return normalizarWebUrl(cfg?.ingressoWebUrl, '/ingresso');
}

function normalizarWebUrl(url: string | undefined, padrao: string): string {
  return (url ?? '').trim().replace(/\/+$/, '') || padrao;
}

/**
 * Recusa a configuração sem os dados essenciais para abrir o aplicativo: o endereço da API e os
 * dois campos do provedor usados no login. A mensagem cita o campo, nunca o valor recebido.
 *
 * @throws Error quando `apiUrl`, `oidc.issuerUrl` ou `oidc.clientId` não é texto preenchido, ou
 * quando o bloco `oidc` não existe.
 */
export function conferirEnderecosObrigatorios(cfg: AppConfig): void {
  exigirTextoPreenchido(cfg.apiUrl, 'apiUrl');
  const oidc = resolveOidcConfig(cfg);
  exigirTextoPreenchido(oidc.issuerUrl, 'oidc.issuerUrl');
  exigirTextoPreenchido(oidc.clientId, 'oidc.clientId');
}

function exigirTextoPreenchido(valor: unknown, campo: string): void {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new Error(`runtime-config.json deve informar "${campo}" com um texto preenchido.`);
  }
}

export function resolveOidcConfig(cfg: AppConfig): OidcRuntimeConfig {
  if (!cfg.oidc) {
    throw new Error('runtime-config.json deve conter o bloco "oidc" com issuerUrl e clientId.');
  }
  exigirNumeroPositivo(cfg.oidc, 'antecedenciaDaRenovacaoEmSegundos');
  exigirNumeroPositivo(cfg.oidc, 'periodoMaximoDaSessaoEmSegundos');
  return cfg.oidc;
}

function exigirNumeroPositivo(
  oidc: OidcRuntimeConfig,
  campo: 'antecedenciaDaRenovacaoEmSegundos' | 'periodoMaximoDaSessaoEmSegundos',
): void {
  const valor = oidc[campo];
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) {
    throw new Error(
      `runtime-config.json deve informar "oidc.${campo}" com um número maior que zero.`,
    );
  }
}
