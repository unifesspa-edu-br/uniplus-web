import { expect, test, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { PROCESSO_ID } from '../support/persona-da-inscricao';

async function abrirComIndicacao(page: Page, indica: boolean): Promise<void> {
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
  await page.route(new RegExp(`/processos-seletivos/${PROCESSO_ID}/inscricao$`), async (rota) => {
    if (rota.request().method() !== 'POST') return rota.fallback();
    const resposta = await rota.fetch();
    if (!resposta.ok()) return rota.fulfill({ response: resposta });
    const inscricao = (await resposta.json()) as { escolhasDeCurso: Record<string, unknown> };
    return rota.fulfill({
      response: resposta,
      json: {
        ...inscricao,
        escolhasDeCurso: {
          ...inscricao.escolhasDeCurso,
          indicaCursoDaListaDeEspera: indica,
          ofertaCursoListaDeEsperaId: null,
        },
      },
    });
  });
  await page.reload();
}

const pergunta = 'Em qual curso você quer ficar na lista de espera?';

test('edital que pede mostra a pergunta sem resposta e aceita não participar pelo teclado', async ({
  page,
}) => {
  await abrirComIndicacao(page, true);
  const grupo = page.getByRole('radiogroup', { name: pergunta });
  await expect(grupo).toBeVisible();
  await expect(grupo.locator('input:checked')).toHaveCount(0);
  const naoParticipar = grupo.getByRole('radio', { name: 'Não quero participar' });
  await naoParticipar.focus();
  await page.keyboard.press('Space');
  await expect(naoParticipar).toBeChecked();
});

test('edital que não pede não mostra a pergunta', async ({ page }) => {
  await abrirComIndicacao(page, false);
  await expect(page.getByRole('radiogroup', { name: pergunta })).toHaveCount(0);
});
