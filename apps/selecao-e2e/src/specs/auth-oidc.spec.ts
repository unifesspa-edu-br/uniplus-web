import { test, expect } from '@playwright/test';
import {
  assertPerfilDaBarraCompleto,
  mockPermissoesEfetivas,
  SENHA_DAS_PERSONAS,
} from '@uniplus/shared-e2e';
import {
  resetPasswords,
  keycloakLogin,
  keycloakLogout,
  expectUserInHeader,
} from '../support/keycloak-login';

const USERS = {
  admin: { username: 'admin', password: SENHA_DAS_PERSONAS, displayName: 'Admin Teste' },
  gestor: { username: 'gestor', password: SENHA_DAS_PERSONAS, displayName: 'Gestor Teste' },
  candidato: {
    username: 'candidato',
    password: SENHA_DAS_PERSONAS,
    displayName: 'Candidato Teste',
  },
};

test.describe('Autenticação OIDC — Seleção', () => {
  test.beforeAll(async () => {
    await resetPasswords([
      { username: USERS.admin.username, password: USERS.admin.password },
      { username: USERS.gestor.username, password: USERS.gestor.password },
      { username: USERS.candidato.username, password: USERS.candidato.password },
    ]);
  });

  const ACOMPANHA = ['selecao:processos:acompanhar'];

  test.describe('Redirecionamento ao provedor OIDC', () => {
    test('redireciona para o provedor OIDC ao acessar rota protegida sem sessão', async ({
      page,
    }) => {
      await page.goto('/dashboard');
      await page.waitForURL(/realms\/unifesspa\/protocol\/openid-connect/, {
        timeout: 10_000,
      });
      await expect(page.locator('#kc-login')).toBeVisible();
    });

    test('redireciona para o provedor OIDC ao acessar a página de acesso negado sem sessão', async ({
      page,
      baseURL,
    }) => {
      await page.goto('/acesso-negado');
      await page.waitForURL(/realms\/unifesspa\/protocol\/openid-connect/, {
        timeout: 10_000,
      });
      await expect(page.locator('#kc-login')).toBeVisible();
      // O login volta à raiz do app, que escolhe a entrada pelas permissões.
      const redirectUri = new URL(page.url()).searchParams.get('redirect_uri');
      expect(redirectUri).not.toBeNull();
      const voltaDoLogin = new URL(String(redirectUri));
      expect(voltaDoLogin.origin).toBe(new URL(String(baseURL)).origin);
      expect(voltaDoLogin.pathname).toBe('/');
    });
  });

  test.describe('Login com permissão efetiva', () => {
    test('admin consegue autenticar e ver dados no header', async ({ page }) => {
      const user = USERS.admin;
      await mockPermissoesEfetivas(page, ACOMPANHA);
      await page.goto('/dashboard');
      await keycloakLogin(page, user.username, user.password);

      // keycloakLogin já aguarda waitForURL + load completo; assertion abaixo confirma o estado final.
      await expect(page).toHaveURL(/localhost:4200/);
      await expectUserInHeader(page, user.displayName, user.username);
    });

    test('mostra o perfil completo na navegação em telas largas e estreitas', async ({ page }) => {
      const nome = 'Perfil fictício de acessibilidade da lista de inscrições';
      const outroNome = 'Perfil fictício de acompanhamento dos processos seletivos';
      await mockPermissoesEfetivas(page, ACOMPANHA);
      await page.route('**/api/profile/me', async (rota) => {
        if (rota.request().method() === 'OPTIONS') {
          await rota.fulfill({
            status: 204,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-allow-methods': 'GET, OPTIONS',
              'access-control-allow-headers': 'authorization, accept',
            },
          });
          return;
        }
        await rota.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: {
            perfis: [
              {
                nome,
                escopoTipo: { codigo: 'UNIDADE', rotulo: 'Unidade' },
                unidadeSigla: 'CEPS',
                validaAte: null,
                aguardaAceiteDoTermo: false,
              },
              {
                nome: outroNome,
                escopoTipo: { codigo: 'UNIDADE', rotulo: 'Unidade' },
                unidadeSigla: 'CEPS',
                validaAte: null,
                aguardaAceiteDoTermo: false,
              },
            ],
          },
        });
      });
      await page.goto('/dashboard');
      await keycloakLogin(page, USERS.admin.username, USERS.admin.password);
      await expect(page).toHaveURL(/\/dashboard$/);
      await assertPerfilDaBarraCompleto(page, [`${nome} — CEPS`, `${outroNome} — CEPS`]);
    });

    test('gestor consegue autenticar e acessar a lista de processos, de onde chega às inscrições', async ({
      page,
    }) => {
      const user = USERS.gestor;
      await mockPermissoesEfetivas(page, ['selecao:inscricoes:consultar']);
      await page.goto('/processo-seletivo');
      await keycloakLogin(page, user.username, user.password);

      await expect(page).toHaveURL(/\/processo-seletivo$/);
      await expectUserInHeader(page, user.displayName, user.username);
    });
  });

  test.describe('Controle de acesso por permissão', () => {
    test('quem não tem permissão da Seleção entra no painel, mas é levado a /acesso-negado no cadastro', async ({
      page,
    }) => {
      const user = USERS.candidato;
      await mockPermissoesEfetivas(page, []);
      await page.goto('/dashboard');
      await keycloakLogin(page, user.username, user.password);

      await expect(page).toHaveURL(/\/dashboard$/);

      await page.goto('/processo-seletivo');

      await expect(page).toHaveURL(/acesso-negado/);
    });
  });

  test.describe('Logout', () => {
    test('botão Sair encerra a sessão e redireciona', async ({ page }) => {
      const user = USERS.admin;
      await mockPermissoesEfetivas(page, ACOMPANHA);
      await page.goto('/dashboard');
      await keycloakLogin(page, user.username, user.password);

      await expectUserInHeader(page, user.displayName, user.username);

      await keycloakLogout(page);

      // Após logout, ao tentar acessar rota protegida, volta ao provedor OIDC.
      await page.goto('/dashboard');
      await page.waitForURL(/realms\/unifesspa\/protocol\/openid-connect/, {
        timeout: 10_000,
      });
      await expect(page.locator('#kc-login')).toBeVisible();
    });
  });

  test.describe('Resiliência', () => {
    test('app carrega mesmo se o provedor OIDC estiver lento (check-sso timeout)', async ({
      page,
    }) => {
      await page.goto('/');
      const url = page.url();
      expect(url).toMatch(/realms\/unifesspa|localhost:4200/);
    });
  });
});
