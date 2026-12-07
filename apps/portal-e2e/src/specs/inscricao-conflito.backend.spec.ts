import { expect, test, type Route } from '@playwright/test';
import { runAxeWcagAA, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { PROCESSO_ID } from '../support/persona-da-inscricao';
import { campo, irParaSecao } from '../support/preenchimento-da-inscricao';

interface InscricaoSimulada {
  eTag: string;
  formulario: { respostas: Record<string, unknown> };
  [chave: string]: unknown;
}

const cabecalhos = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, if-match',
  'access-control-expose-headers': 'etag',
};

test('preserva a resposta quando outra janela salva a mesma inscrição', async ({
  page,
  context,
}) => {
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
  let gravada: InscricaoSimulada | undefined;
  let revisao = 1;
  const eTag = () =>
    `"01900000-0000-7000-8000-000000000001:${revisao}:01900000-0000-7000-8000-000000000002"`;
  await context.route(
    new RegExp(`/processos-seletivos/${PROCESSO_ID}/inscricao$`),
    async (rota: Route) => {
      const pedido = rota.request();
      if (pedido.method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: cabecalhos });
      if (pedido.method() !== 'POST' && pedido.method() !== 'PUT') return rota.fallback();
      if (!gravada) {
        if (pedido.method() !== 'POST') return rota.fallback();
        const inicial = await rota.fetch();
        if (!inicial.ok()) return rota.fulfill({ response: inicial });
        gravada = {
          ...((await inicial.json()) as InscricaoSimulada),
          eTag: eTag(),
        };
      }
      if (pedido.method() === 'PUT') {
        if (pedido.headers()['if-match'] !== eTag()) {
          return rota.fulfill({
            status: 412,
            contentType: 'application/problem+json',
            headers: cabecalhos,
            json: {
              type: 'https://unifesspa-edu-br.github.io/uniplus-developers/erros/uniplus.selecao.inscricao.precondicao_falhou',
              title: 'O If-Match não corresponde ao estado atual da inscrição',
              status: 412,
              detail:
                'O If-Match informado não corresponde ao estado atual da inscrição — releia e refaça a operação.',
              instance: 'urn:uuid:01900000-0000-7000-8000-000000000000',
              code: 'uniplus.selecao.inscricao.precondicao_falhou',
              traceId: '01900000000070008000000000000000',
            },
          });
        }
        const corpo = pedido.postDataJSON() as { respostas: Record<string, unknown> };
        revisao += 1;
        gravada = {
          ...gravada,
          eTag: eTag(),
          formulario: { ...gravada.formulario, respostas: corpo.respostas },
        };
      }
      return rota.fulfill({
        status: 200,
        headers: cabecalhos,
        json: gravada,
      });
    },
  );
  await page.reload();
  const outra = await context.newPage();
  await outra.goto(`/inscricao/${PROCESSO_ID}`);
  await irParaSecao(page, 'Dados do candidato');
  await irParaSecao(outra, 'Dados do candidato');
  await campo(outra, 'Nome da mãe').fill('Resposta desta janela');
  await campo(page, 'Nome da mãe').fill('Resposta da outra janela');
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.')).toBeAttached();
  await outra.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(campo(outra, 'Nome da mãe')).toHaveValue('Resposta desta janela');
  await expect(
    outra
      .locator('ui-alert[heading="A inscrição foi atualizada"]')
      .getByText(
        'Recarregamos a inscrição. Outra janela alterou suas respostas. Confira e tente novamente.',
      ),
  ).toBeVisible();
  await expect(outra.getByText('Resposta da outra janela', { exact: true })).toBeVisible();
  const atalho = outra.getByRole('button', { name: 'Nome da mãe', exact: true });
  await atalho.focus();
  await outra.keyboard.press('Enter');
  await expect(campo(outra, 'Nome da mãe')).toBeFocused();
  const acessibilidade = await runAxeWcagAA(outra, { exclude: ['vlibras-widget, [vw]'] });
  expect(acessibilidade.violations).toEqual([]);
  await outra.setViewportSize({ width: 320, height: 800 });
  await expect
    .poll(() => outra.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});
