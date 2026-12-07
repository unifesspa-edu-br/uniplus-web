import { InjectionToken } from '@angular/core';
import type { AuthConfig } from '../models/auth-config.model';

/**
 * Configuração de autenticação resolvida em runtime (ADR-0021). Provida
 * via factory de `provideRuntimeConfig()` (em `@uniplus/shared-data`)
 * que lê `/assets/runtime-config.json` antes do bootstrap das rotas.
 *
 * O consumer (`provideAuth`) lê este token sem args — desacopla
 * `shared-auth` de `shared-data` (apenas o token cruza a fronteira;
 * a fonte da config é responsabilidade do orquestrador).
 *
 * Não tem `providedIn: 'root'` por design — apps que não fizerem
 * `provideRuntimeConfig()` antes de `provideAuth()` falham com erro
 * claro de DI ao subir, e o fitness `runtime-config.fitness.spec.ts`
 * captura essa omissão no CI.
 */
export const AUTH_CONFIG = new InjectionToken<AuthConfig>('AUTH_CONFIG');

/**
 * Lista de URLs (prefixos de origem) para as quais o `tokenInterceptor`
 * pode anexar o header `Authorization: Bearer <token>`.
 *
 * Qualquer requisição cuja URL não comece por nenhum dos prefixos
 * configurados NÃO recebe o Bearer, evitando vazamento de credenciais
 * para domínios externos.
 *
 * Derivado pelo `provideAuth` a partir de `AUTH_CONFIG.allowedUrls`.
 */
export const AUTH_ALLOWED_URLS = new InjectionToken<readonly string[]>('AUTH_ALLOWED_URLS', {
  providedIn: 'root',
  factory: () => [],
});

/**
 * Origin absoluta da API que serve `GET /api/profile/me` (o perfil do usuário
 * autenticado). Provida por `provideRuntimeConfig()` a partir do `apiUrl` —
 * mantém `shared-auth` desacoplado de `shared-data`, como `AUTH_CONFIG`.
 */
export const PROFILE_BASE_PATH = new InjectionToken<string>('PROFILE_BASE_PATH');

/**
 * Origin absoluta da API que serve o módulo Autorização (`/api/autorizacao/*`). Provida por
 * `provideRuntimeConfig()` a partir do `apiUrl`. Vive aqui, e não em `shared-data`, porque as
 * permissões efetivas são consultadas por `shared-auth`; os clientes do módulo reexportam o mesmo
 * token.
 */
export const AUTORIZACAO_BASE_PATH = new InjectionToken<string>('AUTORIZACAO_BASE_PATH');

/**
 * Provedor pelo qual o app declara que a pessoa entra. Opcional e sem valor padrão: sem ele, o
 * cabeçalho mostra o "Entrar" genérico. O portal do candidato, cujo cliente só aceita o gov.br,
 * o provê no `app.config`.
 */
export interface ProvedorDeLogin {
  readonly id: 'govbr';
}

export const PROVEDOR_DE_LOGIN = new InjectionToken<ProvedorDeLogin>('PROVEDOR_DE_LOGIN');

export const ROTA_DA_PAGINA_INICIAL_PUBLICA = '/processos';

export const IR_A_PAGINA_INICIAL_PUBLICA = new InjectionToken<() => void>(
  'IR_A_PAGINA_INICIAL_PUBLICA',
);
