import { expect, test } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { PROCESSO_ID } from '../support/persona-da-inscricao';

test('a escolha apresenta os nomes completos devolvidos pela API', async ({ page }) => {
  let nomes: string[] = [];
  await page.route(new RegExp(`/processos-seletivos/${PROCESSO_ID}/inscricao$`), async (rota) => {
    if (rota.request().method() !== 'POST') return rota.fallback();
    const resposta = await rota.fetch();
    if (!resposta.ok()) return rota.fulfill({ response: resposta });
    const inscricao = (await resposta.json()) as {
      escolhasDeCurso: { ofertas: { nome: string }[] };
    };
    nomes = inscricao.escolhasDeCurso.ofertas.map((oferta) => oferta.nome);
    return rota.fulfill({ response: resposta });
  });
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
  const seletor = page.locator('#inscricao-oferta');
  await expect(seletor).toBeVisible();
  expect(nomes.length).toBeGreaterThan(0);
  const textos = await seletor.locator('option').allTextContents();
  expect(textos.slice(1).map((texto) => texto.trim())).toEqual(
    [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  );
});
