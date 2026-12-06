import { expect, test, type Page, type Route } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { PROCESSO_ID } from '../support/persona-da-inscricao';

async function responderOfertas(rota: Route, quantidade: number): Promise<void> {
  if (rota.request().method() !== 'POST') return rota.fallback();
  const resposta = await rota.fetch();
  if (!resposta.ok()) return rota.fulfill({ response: resposta });
  const inscricao = (await resposta.json()) as {
    escolhasDeCurso: { ofertas: { ofertaCursoOrigemId: string; nome: string }[] };
  };
  const ofertas = inscricao.escolhasDeCurso.ofertas;
  if (ofertas.length > 0 && quantidade === 2) {
    ofertas[1] = {
      ...ofertas[0],
      ofertaCursoOrigemId: 'oferta-de-teste',
      nome: 'Curso de teste — Integral',
    };
  }
  inscricao.escolhasDeCurso.ofertas = ofertas.slice(0, quantidade);
  await rota.fulfill({ response: resposta, json: inscricao });
}

async function nomesDasOfertas(page: Page, quantidade: number): Promise<string[]> {
  const caminho = new RegExp(`/processos-seletivos/${PROCESSO_ID}/inscricao$`);
  await page.route(caminho, (rota) => responderOfertas(rota, quantidade));
  const resposta = page.waitForResponse(
    (resposta) => caminho.test(resposta.url()) && resposta.request().method() === 'POST',
  );
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
  const inscricao = (await (await resposta).json()) as {
    escolhasDeCurso: { ofertas: { nome: string }[] };
  };
  return inscricao.escolhasDeCurso.ofertas.map((oferta) => oferta.nome);
}

test('uma oferta apresenta o nome completo devolvido pela API', async ({ page }) => {
  const nomes = await nomesDasOfertas(page, 1);
  expect(nomes).toHaveLength(1);
  await expect(page.locator('.inscricao-curso')).toHaveText(`Curso: ${nomes[0]}`);
});

test('a escolha apresenta os nomes completos devolvidos pela API', async ({ page }) => {
  const nomes = await nomesDasOfertas(page, 2);
  expect(nomes).toHaveLength(2);
  const seletor = page.locator('#inscricao-oferta input');
  await expect(seletor).toBeVisible();
  await seletor.focus();
  const textos = await page.locator('#inscricao-oferta [role=option]').allTextContents();
  expect(textos.map((texto) => texto.trim())).toEqual(
    [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  );
});
