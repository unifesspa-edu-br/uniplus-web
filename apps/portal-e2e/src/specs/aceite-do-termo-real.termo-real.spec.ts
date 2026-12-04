import { expect, test, type Page } from '@playwright/test';
import { chamarApi, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import type { AceitePendente, RespostaDoPerfil } from '@uniplus/shared-auth/bootstrap';
import { resetPasswords, keycloakLogin } from '../support/keycloak-login';
import { aceitar, capturar, CONTINUAR, janela } from '../support/passos-do-aceite-do-termo';
import {
  acessoProtegido,
  limparAceites,
  pendencias,
  preparar,
  repetirAceite,
} from '../support/aceite-do-termo-real';

const ACEITA = 'betina.neves';
const CONTINUA = 'caroline.jesus';

test.setTimeout(180_000);

test.afterEach(async () => limparAceites());
test.afterAll(async () => limparAceites());

test.beforeAll(async () => {
  const pessoas = [
    ACEITA,
    CONTINUA,
    'leandro.viana',
    'diogo.souza',
    'manoel.aparicio',
    'isabella.figueiredo',
  ];
  await resetPasswords(pessoas.map((username) => ({ username, password: SENHA_DAS_PERSONAS })));
});

async function entrar(page: Page, pessoa: string): Promise<void> {
  await page.goto('/inscricao');
  await keycloakLogin(page, pessoa, SENHA_DAS_PERSONAS, {
    expectRedirectTo: /^https?:\/\/[^/]+\/inscricao(?:[?#]|$)/,
  });
  await expect(janela(page)).toBeVisible({ timeout: 15_000 });
}

async function conferirBloqueio(pessoa: string): Promise<void> {
  const resposta = await acessoProtegido(pessoa);
  expect(resposta.status).toBe(403);
  expect(JSON.stringify(resposta.corpo)).toContain(
    'uniplus.auth.aceite_do_termo_de_confidencialidade_pendente',
  );
}

async function conferirVersao(page: Page, pendencia: AceitePendente): Promise<void> {
  const dialogo = janela(page);
  await expect(
    dialogo.getByRole('region', { name: new RegExp(`versão ${pendencia.versao.numero}`) }),
  ).toBeVisible();
  await expect(dialogo).toContainText(pendencia.versao.ato);
  await expect(dialogo).toContainText(pendencia.versao.resumo);
  await expect(dialogo).toContainText('Finalidade');
  await expect(dialogo).toContainText('protegidos');
}

async function conferirPerfil(pessoa: string, concessaoId: string): Promise<void> {
  const perfil = await chamarApi<RespostaDoPerfil>(pessoa, 'GET', '/api/profile/me');
  expect(perfil.status).toBe(200);
  expect(
    perfil.corpo.perfis.find((item) => item.concessaoId === concessaoId)?.aguardaAceiteDoTermo,
  ).toBe(false);
}

async function conferirRepeticao(
  pessoa: string,
  versaoId: string,
  chave: string,
  corpo: unknown,
): Promise<void> {
  const repetido = await repetirAceite(pessoa, versaoId, chave);
  expect(repetido.status).toBe(201);
  expect(repetido.corpo).toEqual(corpo);
  const conflito = await repetirAceite(pessoa, versaoId, crypto.randomUUID());
  expect(conflito.status).toBe(409);
  expect(JSON.stringify(conflito.corpo)).toContain('uniplus.autorizacao.termo.sem_aceite_pendente');
}

async function enviarPelaJanela(page: Page, pendencia: AceitePendente): Promise<void> {
  const envio = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().includes('/aceites'),
  );
  await aceitar(page);
  const resposta = await envio;
  expect(resposta.status()).toBe(201);
  const chave = resposta.request().headers()['idempotency-key'];
  expect(chave).toBeTruthy();
  await conferirRepeticao(ACEITA, pendencia.versao.id, chave, await resposta.json());
}

test('aceita a versão real e libera o perfil', async ({ page }, info) => {
  const pendencia = await preparar(ACEITA);
  await conferirBloqueio(ACEITA);
  await entrar(page, ACEITA);
  await conferirVersao(page, pendencia);
  await capturar(page, info, 'real-aberta');
  await enviarPelaJanela(page, pendencia);
  await expect(janela(page)).toHaveCount(0);
  expect(await pendencias(ACEITA)).toEqual([]);
  await conferirPerfil(ACEITA, pendencia.perfis[0].concessaoId);
  expect((await acessoProtegido(ACEITA)).status).toBe(200);
});

test('continua no portal sem aceitar as ações protegidas', async ({ page }) => {
  await preparar(CONTINUA);
  await conferirBloqueio(CONTINUA);
  await entrar(page, CONTINUA);
  await janela(page).getByRole('button', { name: CONTINUAR }).click();
  await expect(janela(page)).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Editais' })
    .click();
  await expect(page).toHaveURL(/\/processos/);
  await expect(janela(page)).toHaveCount(0);
  expect(await pendencias(CONTINUA)).toHaveLength(1);
  await conferirBloqueio(CONTINUA);
});
