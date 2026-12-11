import AxeBuilder from '@axe-core/playwright';
import type { CertameNaVitrineDto } from '@uniplus/shared-data/selecao';
import { expect, type Locator, test, type Page } from '@playwright/test';

const origem = new URL(process.env['BASE_URL'] || 'http://localhost:4202').origin;
const emissor = `${origem}/realms/unifesspa`;
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};
const emBreve: CertameNaVitrineDto = {
  processoSeletivoId: '01960000-0000-7000-0000-000000000091',
  identificadorLegivel: 'processo-teste-1',
  numero: '001/2030',
  nome: 'Processo Seletivo de Teste — Primeiro',
  tipoProcesso: { codigo: 'EDUCACAO_DO_CAMPO', nome: 'Processo Seletivo de Teste' },
  modalidadesOfertadas: ['AC'],
  inscricoesDe: '2030-10-20T12:00:00Z',
  inscricoesAte: '2030-11-20T12:00:00Z',
  totalDeVagas: 10,
  situacao: { codigo: 'EM_BREVE' as CertameNaVitrineDto['situacao']['codigo'], rotulo: 'Em breve' },
};
const encerrado: CertameNaVitrineDto = {
  ...emBreve,
  processoSeletivoId: '01960000-0000-7000-0000-000000000092',
  identificadorLegivel: 'processo-teste-2',
  nome: 'Processo Seletivo de Teste — Encerrado',
  situacao: {
    codigo: 'ENCERRADAS' as CertameNaVitrineDto['situacao']['codigo'],
    rotulo: 'Encerrado',
  },
};

const comInscricoesAbertas: CertameNaVitrineDto = {
  ...emBreve,
  nome: 'Processo Seletivo Especial de Medicina para Ingresso na Universidade Federal do Sul e Sudeste do Pará',
  inscricoesDe: '2030-10-10T12:00:00Z',
  situacao: {
    codigo: 'INSCRICOES_ABERTAS' as CertameNaVitrineDto['situacao']['codigo'],
    rotulo: 'Inscrições abertas',
  },
};

async function simularServicos(page: Page): Promise<void> {
  await page.route(/\/assets\/runtime-config\.json(\?.*)?$/, (rota) =>
    rota.fulfill({
      json: {
        apiUrl: 'http://localhost:5000',
        oidc: {
          issuerUrl: emissor,
          clientId: 'portal-web',
          antecedenciaDaRenovacaoEmSegundos: 60,
          periodoMaximoDaSessaoEmSegundos: 86400,
        },
      },
    }),
  );
}

async function simularAutenticacao(page: Page): Promise<void> {
  await page.route(`${emissor}/protocol/openid-connect/3p-cookies/step1.html`, (rota) =>
    rota.fulfill({
      contentType: 'text/html',
      body: '<script>parent.postMessage("supported", "*");</script>',
    }),
  );
  await page.route(`${emissor}/protocol/openid-connect/auth?*`, (rota) => {
    const url = new URL(rota.request().url());
    const retorno = `${url.searchParams.get('redirect_uri')}#error=login_required&state=${url.searchParams.get('state')}`;
    return rota.fulfill({
      contentType: 'text/html',
      body: `<script>location.replace(${JSON.stringify(retorno)});</script>`,
    });
  });
}

async function simularCertames(page: Page, destaque = emBreve): Promise<void> {
  await page.route(/\/api\/selecao\/certames(\?.*)?$/, (rota) =>
    rota.request().method() === 'OPTIONS'
      ? rota.fulfill({ status: 204, headers: cors })
      : rota.fulfill({
          headers: cors,
          contentType: 'application/vnd.uniplus.certame.v1+json',
          body: JSON.stringify([encerrado, destaque]),
        }),
  );
  await page.route(/\/api\/portal\/certames\/[^/?]+(\?.*)?$/, (rota) =>
    rota.fulfill({ status: rota.request().method() === 'OPTIONS' ? 204 : 404, headers: cors }),
  );
}

for (const largura of [320, 390, 768, 1280]) {
  test(`destaque em breve na largura ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.clock.install({ time: new Date('2030-10-17T12:00:00Z') });
    await simularServicos(page);
    await simularAutenticacao(page);
    await simularCertames(page);
    await page.goto('/processos');
    const destaque = page.getByRole('region', { name: emBreve.nome });
    await expect(destaque.getByText('Abre em 20 out 2030')).toBeVisible();
    await expect(destaque.getByRole('link', { name: /Inscrever-me/ })).toHaveCount(0);
    await expect(destaque.getByRole('link', { name: 'Ver todos os editais' })).toBeVisible();
    await expect(destaque).toMatchAriaSnapshot(`
      - region "Processo Seletivo de Teste — Primeiro":
        - text: Em breve
        - heading "Processo Seletivo de Teste — Primeiro" [level=2]
        - paragraph: Abre em 20 out 2030
        - link "Ver todos os editais"
    `);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: `tmp/playwright/destaque-em-breve-${largura}.png`,
      fullPage: true,
    });
  });
}

function verificarLimitesHorizontais(destaque: Locator): Promise<boolean> {
  return destaque.evaluate((card) => {
    const limites = card.getBoundingClientRect();
    const conteudos = card.querySelectorAll('h2, p, ui-tag, a');
    return Array.from(conteudos).every((conteudo) => {
      const texto = document.createRange();
      texto.selectNodeContents(conteudo);
      return [conteudo.getBoundingClientRect(), ...texto.getClientRects()].every(
        ({ left, right }) => left >= limites.left && right <= limites.right,
      );
    });
  });
}

test('mantém o título e as duas ações do destaque dentro do card com fonte ampliada', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 859 });
  await page.clock.install({ time: new Date('2030-10-17T12:00:00Z') });
  await simularServicos(page);
  await simularAutenticacao(page);
  await simularCertames(page, comInscricoesAbertas);
  await page.goto('/processos');
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  const destaque = page.getByRole('region', { name: comInscricoesAbertas.nome });
  await expect(destaque.getByRole('link', { name: 'Inscrever-me agora' })).toBeVisible();
  await expect(destaque.getByRole('link', { name: 'Ver todos os editais' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => verificarLimitesHorizontais(destaque)).toBe(true);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
