import { expect, test } from '@playwright/test';
import {
  acompanharTokens,
  criarClienteDeSessaoCurta,
  esperarAteOInstante,
  GESTOR_DE_ACESSOS,
  keycloakLogin,
  SENHA_DAS_PERSONAS,
  type ClienteDeSessaoCurta,
} from '@uniplus/shared-e2e';
import {
  ACESSO_EM_SEGUNDOS,
  MARGEM_DO_FIM_DO_PERIODO_EM_SEGUNDOS,
  PERIODO_MAXIMO_EM_SEGUNDOS,
  TITULO_DO_AVISO_DE_SESSAO_ENCERRADA,
  TITULO_DO_AVISO_DE_SESSAO_PERTO_DE_ACABAR,
} from '../support/prazos-da-sessao-curta';

/**
 * Contra o provedor de login real: com a aba parada, a sessão acaba no prazo de ociosidade, sem a
 * pessoa voltar a agir. O cliente de login do teste tem prazos curtos (acesso de 20 s, ociosidade
 * de 45 s, período máximo de 300 s), para o fim chegar em segundos reais; o realm compartilhado não
 * muda. Recarregada cedo, a página reconhece a inatividade: o vencimento fica bem antes de 120 s do
 * fim do período máximo, e o aviso oferece "Continuar".
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const OCIOSIDADE_EM_SEGUNDOS = 45;
const CONFERENCIA_ANTES_DA_OCIOSIDADE_EM_SEGUNDOS = 25;
const ESPERA_DO_AVISO_DA_SESSAO_MS = 15_000;
// Faltam 20 s (45 − 25) para a ociosidade, mais 20 s de folga para o diálogo aparecer.
const ESPERA_DO_ENCERRAMENTO_POR_OCIOSIDADE_MS = 40_000;

test.describe('Sessão parada, com o provedor de login real', () => {
  let cliente: ClienteDeSessaoCurta;

  test.beforeAll(async () => {
    cliente = await criarClienteDeSessaoCurta(APP, {
      acessoEmSegundos: ACESSO_EM_SEGUNDOS,
      ociosidadeEmSegundos: OCIOSIDADE_EM_SEGUNDOS,
      periodoMaximoEmSegundos: PERIODO_MAXIMO_EM_SEGUNDOS,
    });
  });
  test.afterAll(async () => cliente?.remover());

  test('avisa logo, não renova sem ação da pessoa e encerra no prazo de ociosidade', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const contexto = await browser.newContext({
      baseURL: APP,
      storageState: { cookies: [], origins: [] },
    });
    const page = await contexto.newPage();
    await page.route('**/assets/runtime-config.json', async (rota) => {
      const resposta = await rota.fetch();
      const config = await resposta.json();
      config.oidc.clientId = cliente.clientId;
      config.oidc.periodoMaximoDaSessaoEmSegundos = PERIODO_MAXIMO_EM_SEGUNDOS;
      await rota.fulfill({ response: resposta, json: config });
    });
    const { sessoes } = acompanharTokens(page);
    await page.goto('/dashboard');
    await keycloakLogin(page, GESTOR_DE_ACESSOS, SENHA_DAS_PERSONAS, {
      expectRedirectTo: new RegExp(APP.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    });

    const aviso = page.getByRole('dialog', { name: TITULO_DO_AVISO_DE_SESSAO_PERTO_DE_ACABAR });
    const continuar = aviso.getByRole('button', { name: 'Continuar' });
    await expect(aviso).toBeVisible({ timeout: ESPERA_DO_AVISO_DA_SESSAO_MS });
    await expect(continuar).toBeVisible();

    await page.reload();
    await expect(aviso).toBeVisible({ timeout: ESPERA_DO_AVISO_DA_SESSAO_MS });
    await expect(continuar).toBeVisible();
    const { autenticadoEm, fimDoPeriodo } = sessoes[sessoes.length - 1];
    expect(fimDoPeriodo).toBeLessThan(
      autenticadoEm + PERIODO_MAXIMO_EM_SEGUNDOS - MARGEM_DO_FIM_DO_PERIODO_EM_SEGUNDOS,
    );

    const renovacoesAceitas: string[] = [];
    page.on('response', (resposta) => {
      if (resposta.url().includes('/protocol/openid-connect/token') && resposta.ok()) {
        renovacoesAceitas.push(resposta.url());
      }
    });

    await esperarAteOInstante(Date.now() + CONFERENCIA_ANTES_DA_OCIOSIDADE_EM_SEGUNDOS * 1000);
    await expect(
      page.getByRole('dialog', { name: TITULO_DO_AVISO_DE_SESSAO_ENCERRADA }),
    ).toBeHidden();

    await expect(
      page.getByRole('dialog', { name: TITULO_DO_AVISO_DE_SESSAO_ENCERRADA }),
    ).toBeVisible({ timeout: ESPERA_DO_ENCERRAMENTO_POR_OCIOSIDADE_MS });
    await expect(
      page.getByRole('dialog', { name: TITULO_DO_AVISO_DE_SESSAO_PERTO_DE_ACABAR }),
    ).toBeHidden();
    expect(renovacoesAceitas).toEqual([]);
    await contexto.close();
  });
});
