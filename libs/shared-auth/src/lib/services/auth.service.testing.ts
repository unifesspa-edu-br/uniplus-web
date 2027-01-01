import type Keycloak from 'keycloak-js';
import type { AuthService } from './auth.service';

/** Espia a fábrica privada do cliente Keycloak, que os testes de `init()` substituem por um duplo. */
export function espiarCriacaoDoKeycloak(service: AuthService) {
  return vi.spyOn(service as unknown as { createKeycloak: () => Keycloak }, 'createKeycloak');
}

/** O cliente de login como os testes o simulam, com as credenciais que a biblioteca apaga. */
export interface ClienteDeLogin {
  token?: string;
  tokenParsed?: unknown;
  refreshToken?: string;
  refreshTokenParsed?: unknown;
  idToken?: string;
  idTokenParsed?: unknown;
  subject?: string;
  realmAccess?: unknown;
  resourceAccess?: unknown;
  authenticated?: boolean;
}

/** O que o keycloak-js apaga na recusa 400 da renovação: todas as credenciais e a sessão do cliente. */
export function apagarCredenciais(cliente: ClienteDeLogin): void {
  delete cliente.token;
  delete cliente.tokenParsed;
  delete cliente.subject;
  delete cliente.realmAccess;
  delete cliente.resourceAccess;
  delete cliente.refreshToken;
  delete cliente.refreshTokenParsed;
  delete cliente.idToken;
  delete cliente.idTokenParsed;
  cliente.authenticated = false;
}

/**
 * Serve a página sob um mount point (`<base href>`) até o fim do teste; devolve a limpeza
 * que o `beforeEach` do Vitest executa ao terminar.
 */
export function instalarBase(href: string): () => void {
  const base = document.createElement('base');
  base.href = href;
  document.head.appendChild(base);
  return () => base.remove();
}
