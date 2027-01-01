import type { KeycloakInitOptions } from 'keycloak-js';
import { primeiraDescricao } from '../models/descricao-do-erro';
import type { UniPlusTokenClaims } from '../models/token-claims.model';
import type { UserProfile } from '../models/user.model';

/** O que o AuthService lê dos claims e da configuração para criar e descrever o cliente de login. */
export function perfilDosClaims(
  claims: UniPlusTokenClaims,
  subject: string | undefined,
): UserProfile {
  const nomeCivil = claims.name ?? `${claims.given_name ?? ''} ${claims.family_name ?? ''}`.trim();
  return {
    id: subject ?? claims.sub ?? '',
    username: claims.preferred_username ?? '',
    email: claims.email ?? '',
    nomeCivil,
    nomeSocial: claims.nomeSocial,
    cpf: claims.cpf ?? '',
    emissor: claims.iss,
  };
}

export interface KeycloakConfig {
  url: string;
  realm: string;
  clientId: string;
}

export function opcoesDoInit(): KeycloakInitOptions {
  return {
    onLoad: 'check-sso',
    silentCheckSsoRedirectUri: new URL('assets/silent-check-sso.html', document.baseURI).toString(),
    checkLoginIframe: false,
  };
}

export function toKeycloakConfig(config: { issuerUrl: string; clientId: string }): KeycloakConfig {
  const issuer = new URL(config.issuerUrl);
  const { realm, basePath } = realmEPrefixoDoCaminho(issuer.pathname);
  return {
    url: basePath ? `${issuer.origin}${basePath}` : issuer.origin,
    realm,
    clientId: config.clientId,
  };
}

const MARCADOR_DO_REALM = '/realms/';
const ISSUER_INCOMPATIVEL = 'issuerUrl OIDC incompatível com o adapter Keycloak atual: ';

/** O realm e o prefixo do caminho do emissor, que o Keycloak serve em `{prefixo}/realms/{realm}`. */
function realmEPrefixoDoCaminho(caminho: string): { realm: string; basePath: string } {
  const markerIndex = caminho.lastIndexOf(MARCADOR_DO_REALM);
  if (markerIndex < 0) throw new Error(`${ISSUER_INCOMPATIVEL}esperado path "/realms/{realm}".`);
  const restante = caminho.slice(markerIndex + MARCADOR_DO_REALM.length).replace(/\/$/, '');
  const realm = decodeURIComponent(restante);
  if (!realm || realm.includes('/'))
    throw new Error(`${ISSUER_INCOMPATIVEL}realm ausente ou inválido.`);
  return { realm, basePath: caminho.slice(0, markerIndex) };
}

export function describeInitError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.length > 0) return error;
  const message = extractErrorDescription(error);
  if (message) return message;
  return 'Não foi possível contatar o provedor de autenticação.';
}

const CAMPOS_DA_DESCRICAO = ['error_description', 'errorDescription', 'description', 'message'];

function extractErrorDescription(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  return typeof error === 'object' ? primeiraDescricao(error, CAMPOS_DA_DESCRICAO) : '';
}
