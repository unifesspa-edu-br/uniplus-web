import { type FileHandle, open, stat, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { Locator, Page, expect, request as playwrightRequest } from '@playwright/test';

export const KEYCLOAK_BASE = process.env['KEYCLOAK_URL'] || 'http://localhost:8080';
export const KEYCLOAK_REALM = 'unifesspa';
const KEYCLOAK_ADMIN_USER = process.env['KEYCLOAK_ADMIN'] || 'admin';
const RESET_LOCK_PATH = path.join(tmpdir(), 'uniplus-keycloak-reset.lock');
const RESET_LOCK_TIMEOUT_MS = 60_000;
const RESET_LOCK_STALE_MS = 60_000;
const RESET_PASSWORD_MAX_ATTEMPTS = 8;

/**
 * Reseta as senhas de múltiplos usuários para valores conhecidos e
 * não-temporários via Keycloak Admin API. Usa uma única sessão de
 * admin token e APIRequestContext para evitar problemas de conexão
 * ao criar/destruir contextos por usuário.
 */
export async function resetPasswords(
  users: Array<{ username: string; password: string }>,
): Promise<void> {
  await withResetLock(() =>
    comSessaoAdmin(async (sessao) => {
      // Reset cada usuário sequencialmente (com retry para StaleStateException do Hibernate)
      for (const usuario of users) await redefinirSenha(sessao, usuario);
    }),
  );
}

export type ContextoDaApi = Awaited<ReturnType<typeof playwrightRequest.newContext>>;

/** A sessão de admin aberta uma vez e reaproveitada por todos os usuários. */
interface SessaoAdmin {
  readonly api: ContextoDaApi;
  readonly authHeader: { Authorization: string };
}

interface UsuarioDeTeste {
  readonly username: string;
  readonly password: string;
}

interface DadosDaNovaSenha extends UsuarioDeTeste {
  readonly userId: string;
}

async function comSessaoAdmin(acao: (sessao: SessaoAdmin) => Promise<void>): Promise<void> {
  const api = await playwrightRequest.newContext({ baseURL: KEYCLOAK_BASE });

  try {
    await acao({ api, authHeader: await autenticarAdmin(api) });
  } finally {
    await api.dispose();
  }
}

export async function autenticarAdmin(api: ContextoDaApi): Promise<{ Authorization: string }> {
  const tokenResp = await api.post('/realms/master/protocol/openid-connect/token', {
    form: {
      grant_type: 'password',
      client_id: 'admin-cli',
      username: KEYCLOAK_ADMIN_USER,
      password: keycloakAdminPassword(),
    },
  });
  const tokenData = await tokenResp.json();
  const adminToken = tokenData.access_token;
  if (!adminToken) throw new Error(`Falha ao obter admin token: ${JSON.stringify(tokenData)}`);
  return { Authorization: `Bearer ${adminToken}` };
}

async function redefinirSenha(
  sessao: SessaoAdmin,
  { username, password }: UsuarioDeTeste,
): Promise<void> {
  const userId = await buscarIdDoUsuario(sessao, username);
  await clearBruteForceFailures(sessao, userId);
  const lastStatus = await enviarNovaSenha(sessao, { userId, username, password });
  if (lastStatus === 500) {
    throw new Error(
      `Falha ao resetar senha de '${username}' após ${RESET_PASSWORD_MAX_ATTEMPTS} tentativas (500 — provável StaleStateException no Keycloak)`,
    );
  }
  await clearBruteForceFailures(sessao, userId);
}

async function buscarIdDoUsuario(
  { api, authHeader }: SessaoAdmin,
  username: string,
): Promise<string> {
  const usersResp = await api.get(
    `/admin/realms/${KEYCLOAK_REALM}/users?username=${username}&exact=true`,
    { headers: authHeader },
  );
  const found = await usersResp.json();
  if (!found.length)
    throw new Error(`Usuário '${username}' não encontrado no realm ${KEYCLOAK_REALM}`);
  return found[0].id as string;
}

/** Tenta de novo enquanto o Keycloak responde 500; devolve o último status. */
async function enviarNovaSenha(sessao: SessaoAdmin, dados: DadosDaNovaSenha): Promise<number> {
  let lastStatus = 0;
  for (let attempt = 0; attempt < RESET_PASSWORD_MAX_ATTEMPTS; attempt++) {
    if (attempt > 0) await delay(250 * attempt);

    lastStatus = await tentarEnviarSenha(sessao, dados);
    if (lastStatus !== 500) break;
  }
  return lastStatus;
}

/** Falha para qualquer resposta que não seja sucesso nem 500 (o 500 é tentado de novo). */
async function tentarEnviarSenha(sessao: SessaoAdmin, dados: DadosDaNovaSenha): Promise<number> {
  const resetResp = await pedirRedefinicaoDeSenha(sessao, dados);
  const status = resetResp.status();
  if (!resetResp.ok() && status !== 500) {
    throw new Error(
      `Falha ao resetar senha de '${dados.username}': ${status} ${await resetResp.text()}`,
    );
  }
  return status;
}

function pedirRedefinicaoDeSenha(
  { api, authHeader }: SessaoAdmin,
  { userId, password }: DadosDaNovaSenha,
): ReturnType<ContextoDaApi['put']> {
  return api.put(`/admin/realms/${KEYCLOAK_REALM}/users/${userId}/reset-password`, {
    headers: { ...authHeader, 'Content-Type': 'application/json' },
    data: JSON.stringify({ type: 'password', value: password, temporary: false }),
  });
}

function keycloakAdminPassword(): string {
  const val = process.env['KEYCLOAK_ADMIN_PASSWORD'];
  if (!val) {
    throw new Error(
      'KEYCLOAK_ADMIN_PASSWORD não definido — configure a variável de ambiente antes de rodar os testes E2E autenticados.',
    );
  }
  return val;
}

async function clearBruteForceFailures(
  { api, authHeader }: SessaoAdmin,
  userId: string,
): Promise<void> {
  const response = await api.delete(
    `/admin/realms/${KEYCLOAK_REALM}/attack-detection/brute-force/users/${userId}`,
    { headers: authHeader },
  );
  if (response.ok() || response.status() === 404) return;
  throw new Error(
    `Falha ao limpar brute-force do usuário '${userId}': ${response.status()} ${await response.text()}`,
  );
}

/**
 * Regex default de redirect pós-login para apps locais.
 * Exclui o Keycloak em `localhost:8080` para evitar encerrar a espera cedo demais
 * antes de voltar para o app sob teste.
 */
const DEFAULT_REDIRECT_PATTERN = /localhost:(?!8080)\d{4}/;

/**
 * Realiza login via UI do Keycloak.
 *
 * Espera que a página já tenha sido redirecionada ao Keycloak
 * (ex.: após navegar para rota protegida por authGuard).
 *
 * `expectRedirectTo` controla a regex de URL esperada após o submit do login.
 * Default `/localhost:\d{4}/` cobre dev local; passe uma regex customizada
 * para staging/prod (ex.: `/staging\.uniplus\.unifesspa\.edu\.br/`).
 */
export async function keycloakLogin(
  page: Page,
  username: string,
  password: string,
  options: { readonly expectRedirectTo?: RegExp; readonly prazoMs?: number } = {},
): Promise<void> {
  const expectRedirectTo = options.expectRedirectTo ?? DEFAULT_REDIRECT_PATTERN;
  const prazoMs = options.prazoMs ?? 10_000;

  await page.waitForSelector('#kc-login', { timeout: prazoMs });
  await preencherCredenciais(page, username, password);
  await trocarSenhaTemporaria(page, password);
  await aguardarRetornoAoApp(page, expectRedirectTo, prazoMs);
}

async function preencherCredenciais(page: Page, username: string, password: string): Promise<void> {
  await page.fill('#username', username);
  await page.fill('#password', password);
  await page.click('#kc-login');
}

/** Se a senha era temporária, o Keycloak mostra formulário de troca. */
async function trocarSenhaTemporaria(page: Page, password: string): Promise<void> {
  const updateForm = page.locator('#kc-passwd-update-form');
  if (await updateForm.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await page.fill('#password-new', password);
    await page.fill('#password-confirm', password);
    await page.click('[type="submit"]');
  }
}

/**
 * Aguarda o redirect de volta à aplicação e o carregamento completo.
 *
 * networkidle é tolerado neste helper porque o fluxo OIDC tem múltiplas
 * requisições paralelas (Keycloak + tokens + perfil do usuário). Esperas
 * determinísticas alternativas (p.ex., aguardar elemento específico) ficam
 * frágeis aqui porque o helper é genérico — quem chama pode estar testando
 * qualquer rota da app. A regra `playwright/no-networkidle` não está
 * habilitada no lint config de `shared-e2e` (lib), apenas nos apps E2E.
 */
async function aguardarRetornoAoApp(
  page: Page,
  expectRedirectTo: RegExp,
  prazoMs: number,
): Promise<void> {
  await page.waitForURL(expectRedirectTo, { timeout: prazoMs });
  await page.waitForLoadState('networkidle');
}

/**
 * Realiza logout clicando no botão "Sair" do header.
 */
export async function keycloakLogout(page: Page): Promise<void> {
  const logoutBtn = await openAccountMenu(page);
  await logoutBtn.click();
  await page.waitForURL(/localhost:\d{4}/, { timeout: 10_000 });
}

/**
 * Verifica que o header exibe as informações do usuário autenticado.
 */
export async function expectUserInHeader(
  page: Page,
  expectedName: string,
  expectedUsername: string,
): Promise<void> {
  // Verificar presença do componente de user info no DOM (sem scoping ao <header>,
  // porque Angular custom elements podem criar fronteiras inesperadas para locators)
  const userInfo = page.locator('auth-user-header-info');
  const trigger = await verificarChipDoTopbar(userInfo, expectedName);
  await trigger.click();
  await verificarIdentidadeNoMenu(page, userInfo, expectedName, expectedUsername);
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
}

/** Chip do topbar: apenas primeiro nome + avatar. Devolve o botão que abre o menu. */
async function verificarChipDoTopbar(userInfo: Locator, expectedName: string): Promise<Locator> {
  await expect(userInfo.getByTestId('auth-user-display-name')).toHaveText(
    firstNameFrom(expectedName),
    { timeout: 5_000 },
  );
  const trigger = userInfo.getByRole('button', {
    name: new RegExp(`^Abrir menu da conta de ${escapeRegExp(expectedName)}$`),
  });
  await expect(trigger).toBeVisible();
  return trigger;
}

/** Identidade completa (nome completo + @username) aparece só ao abrir o menu. */
async function verificarIdentidadeNoMenu(
  page: Page,
  userInfo: Locator,
  expectedName: string,
  expectedUsername: string,
): Promise<void> {
  await expect(userInfo.getByTestId('auth-user-full-name')).toHaveText(expectedName);
  await expect(userInfo.getByTestId('auth-user-username')).toContainText(`@${expectedUsername}`);
  await expect(page.getByRole('menuitem', { name: 'Sair' })).toBeVisible();
}

async function openAccountMenu(page: Page) {
  const trigger = page.getByRole('button', { name: /^Abrir menu da conta de / });
  await expect(trigger).toBeVisible();
  await trigger.click();
  const logoutBtn = page.getByRole('menuitem', { name: 'Sair' });
  await expect(logoutBtn).toBeVisible();
  return logoutBtn;
}

async function withResetLock<T>(action: () => Promise<T>): Promise<T> {
  const handle = await acquireResetLock();
  try {
    return await action();
  } finally {
    await handle.close();
    await unlink(RESET_LOCK_PATH).catch(() => undefined);
  }
}

async function acquireResetLock(): Promise<FileHandle> {
  const deadline = Date.now() + RESET_LOCK_TIMEOUT_MS;

  while (true) {
    const handle = await tentarCriarLock();
    if (handle) return handle;
    if (Date.now() >= deadline) {
      throw new Error(`Timeout aguardando lock de reset de senhas do Keycloak: ${RESET_LOCK_PATH}`);
    }
    await delay(250);
  }
}

/** Devolve `undefined` quando outro processo já tem o lock. */
async function tentarCriarLock(): Promise<FileHandle | undefined> {
  try {
    return await open(RESET_LOCK_PATH, 'wx');
  } catch (error) {
    if (!isNodeError(error) || error.code !== 'EEXIST') {
      throw error;
    }
    await removeStaleResetLock();
    return undefined;
  }
}

async function removeStaleResetLock(): Promise<void> {
  try {
    const info = await stat(RESET_LOCK_PATH);
    if (Date.now() - info.mtimeMs > RESET_LOCK_STALE_MS) {
      await unlink(RESET_LOCK_PATH);
    }
  } catch (error) {
    if (!isNodeError(error) || error.code !== 'ENOENT') {
      throw error;
    }
  }
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === 'object' && error !== null && 'code' in error;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function firstNameFrom(name: string): string {
  return name.trim().split(/\s+/u)[0] ?? '';
}
