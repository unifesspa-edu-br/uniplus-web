import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  entrarComoPersona,
  garantirConcessao,
  assertReflowContract,
  garantirPerfil,
  runAxeWcagAA,
  runAxeWcagAAAApplicable,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { publicadoDoAcompanhamento } from '../fixtures/publicado-do-acompanhamento';
import { rascunhoDoAcompanhamento } from '../fixtures/rascunho-do-acompanhamento';

const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';

const QUEM_CONFIGURA = 'thiago.silva';
const QUEM_SO_ACOMPANHA = 'vera.pereira';
const QUEM_NAO_TEM_PERMISSAO = 'sergio.dias';
const INEXISTENTE = '99999999-9999-4999-8999-999999999999';
const AVISO_PROVISORIO = 'Não há informações de acompanhamento disponíveis no momento';

const PERFIS = [
  {
    persona: QUEM_CONFIGURA,
    permissoes: ['selecao:processos:configurar', 'selecao:processos:acompanhar'],
  },
  { persona: QUEM_SO_ACOMPANHA, permissoes: ['selecao:processos:acompanhar'] },
] as const;

async function nomeAcessivelDoProcesso(botao: Locator): Promise<string> {
  const nome = (await botao.getAttribute('aria-label'))?.replace('Abrir acompanhamento de ', '');
  if (nome === undefined) throw new Error('O processo apresentado não tem nome acessível.');
  return nome;
}

async function verificarIdentificacaoEAbas(pagina: Page, nomeDoProcesso: string): Promise<void> {
  await expect(pagina.getByRole('tab', { name: 'Acompanhamento' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(pagina.getByRole('tab')).toHaveText([
    'Acompanhamento',
    'Inscrições',
    'Homologação',
    'Bancas',
    'Notas',
    'Relatórios',
  ]);
  const trilha = pagina.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(trilha).toContainText('Painel de processos');
  await expect(trilha).toContainText(nomeDoProcesso);
}

async function verificarConteudoDoAcompanhamento(pagina: Page): Promise<void> {
  await expect(
    pagina.getByRole('region', { name: 'Indicadores do processo seletivo', exact: true }),
  ).toBeVisible({ timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS });
  const secao = pagina.getByRole('region', { name: 'Distribuição das inscrições', exact: true });
  await expect(
    secao.getByRole('heading', { level: 2, name: 'Distribuição das inscrições', exact: true }),
  ).toBeVisible();
  await expect(secao.getByText(/^Consultado em /)).toBeVisible({
    timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  });
  await expect(pagina.getByText(AVISO_PROVISORIO)).toHaveCount(0);
}

async function verificarNavegacaoAteRelatoriosEmTelaEstreita(pagina: Page): Promise<void> {
  await pagina.getByRole('tab', { name: 'Acompanhamento' }).focus();
  await pagina.keyboard.press('End');
  await expect(pagina.getByRole('tab', { name: 'Relatórios' })).toBeFocused();
  await expect(pagina.getByRole('tabpanel')).toHaveText(
    'Não há informações de Relatórios disponíveis no momento',
  );
  await assertReflowContract(pagina);
}

test.describe('Acompanhamento do processo seletivo', () => {
  let cenario: { readonly processoId: string; readonly nomeDoProcesso: string };
  let url: string;

  test.beforeAll(async () => {
    test.setTimeout(900_000);
    const publicado = await publicadoDoAcompanhamento();
    cenario = { processoId: publicado.id, nomeDoProcesso: publicado.nome };
    url = `/acompanhamento/processos/${cenario.processoId}`;
    for (const { persona, permissoes } of PERFIS) {
      const perfil = await garantirPerfil(
        `E2E acompanhamento — ${persona}`,
        `Acesso ao acompanhamento para ${persona}.`,
        permissoes,
      );
      await garantirConcessao(persona, perfil, await unidadeDoCertame());
    }
  });

  test('acesso direto e recarregamento identificam o processo, com Acompanhamento selecionado', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(browser, APP, QUEM_SO_ACOMPANHA, url);

    for (let vez = 0; vez < 2; vez++) {
      await verificarConteudoDoAcompanhamento(pagina);
      await expect(
        pagina.getByRole('heading', { level: 1, name: cenario.nomeDoProcesso }),
      ).toBeVisible();
      await verificarIdentificacaoEAbas(pagina, cenario.nomeDoProcesso);
      await pagina.reload();
    }
  });

  test('quem só acompanha não recebe os atalhos de editar nem de publicações', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(browser, APP, QUEM_SO_ACOMPANHA, url);

    await verificarConteudoDoAcompanhamento(pagina);
    await expect(pagina.getByRole('link', { name: 'Editar processo' })).toHaveCount(0);
    await expect(pagina.getByRole('link', { name: 'Publicações' })).toHaveCount(0);
  });

  test('quem configura recebe os atalhos, que levam ao editor e às publicações', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(browser, APP, QUEM_CONFIGURA, url);

    await verificarConteudoDoAcompanhamento(pagina);
    await expect(pagina.getByRole('link', { name: 'Editar processo' })).toHaveAttribute(
      'href',
      `/processo-seletivo/${cenario.processoId}`,
    );
    await expect(pagina.getByRole('link', { name: 'Publicações' })).toHaveAttribute(
      'href',
      `/processo-seletivo/${cenario.processoId}/publicacoes`,
    );
    await pagina.getByRole('link', { name: 'Publicações' }).click();
    await expect(pagina).toHaveURL(
      new RegExp(`/processo-seletivo/${cenario.processoId}/publicacoes`),
    );
  });

  test('a identificação do processo publicado abre sem nenhuma permissão administrativa', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(browser, APP, QUEM_NAO_TEM_PERMISSAO, url);

    await expect(
      pagina.getByRole('heading', { level: 1, name: cenario.nomeDoProcesso }),
    ).toBeVisible();
    await expect(pagina.getByRole('link', { name: 'Editar processo' })).toHaveCount(0);
  });

  test('processo inexistente e identificador malformado mostram não encontrado, com retorno ao painel', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(
      browser,
      APP,
      QUEM_SO_ACOMPANHA,
      `/acompanhamento/processos/${INEXISTENTE}`,
    );

    await expect(
      pagina.getByRole('heading', { name: 'Processo seletivo não encontrado' }),
    ).toBeVisible();
    await expect(pagina.getByRole('tab')).toHaveCount(0);

    await pagina.goto('/acompanhamento/processos/nao-e-um-uuid');
    await expect(
      pagina.getByRole('heading', { name: 'Processo seletivo não encontrado' }),
    ).toBeVisible();
    await expect(pagina.getByRole('tab')).toHaveCount(0);
    await pagina.getByRole('link', { name: 'Voltar ao painel' }).click();
    await expect(pagina).toHaveURL(/\/dashboard$/);
  });

  test('percurso painel → processo → painel', async ({ browser }) => {
    const pagina = await entrarComoPersona(browser, APP, QUEM_SO_ACOMPANHA, '/dashboard');

    const botao = pagina.getByRole('button', { name: /^Abrir acompanhamento de / }).first();
    await expect(botao).toBeVisible();
    const nome = await nomeAcessivelDoProcesso(botao);
    await botao.click();
    await expect(pagina).toHaveURL(/\/acompanhamento\/processos\//);
    await expect(pagina.getByRole('heading', { level: 1, name: nome })).toBeVisible();

    await pagina.getByRole('link', { name: 'Voltar ao painel' }).click();
    await expect(pagina).toHaveURL(/\/dashboard$/);
    await pagina.goBack();
    await pagina
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Painel de processos' })
      .click();
    await expect(pagina).toHaveURL(/\/dashboard$/);
  });

  test('sem violações WCAG A/AA e sem transbordo a 320 px, com o foco visível na ação', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(browser, APP, QUEM_CONFIGURA, url);
    await verificarConteudoDoAcompanhamento(pagina);

    expect((await runAxeWcagAA(pagina)).violations).toEqual([]);

    await pagina.setViewportSize({ width: 320, height: 720 });
    await assertReflowContract(pagina);
    await verificarNavegacaoAteRelatoriosEmTelaEstreita(pagina);
    await pagina.getByRole('link', { name: 'Voltar ao painel' }).focus();
    await expect(pagina.getByRole('link', { name: 'Voltar ao painel' })).toBeFocused();
  });

  test('rascunho: quem não configura vê não encontrado; quem configura vê só o atalho de editar', async ({
    browser,
  }) => {
    const rascunho = await rascunhoDoAcompanhamento(QUEM_CONFIGURA);
    const alvo = `/acompanhamento/processos/${rascunho.id}`;

    const semPermissao = await entrarComoPersona(browser, APP, QUEM_SO_ACOMPANHA, alvo);
    await expect(
      semPermissao.getByRole('heading', { name: 'Processo seletivo não encontrado' }),
    ).toBeVisible();
    await expect(semPermissao.getByText(rascunho.nome)).toHaveCount(0);

    const quemConfigura = await entrarComoPersona(browser, APP, QUEM_CONFIGURA, alvo);
    await expect(
      quemConfigura.getByRole('heading', { level: 1, name: rascunho.nome }),
    ).toBeVisible();
    await expect(quemConfigura.getByRole('link', { name: 'Editar processo' })).toBeVisible();
    await expect(quemConfigura.getByRole('link', { name: 'Publicações' })).toHaveCount(0);
  });

  test('tema contraste: sem violações WCAG AA/AAA aplicáveis e sem transbordo a 320 px', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(browser, APP, QUEM_CONFIGURA, url);
    await verificarConteudoDoAcompanhamento(pagina);

    await pagina.evaluate(() =>
      window.localStorage.setItem(
        'uniplus.a11y',
        JSON.stringify({ theme: 'auto', contrast: true, fontMode: 'default' }),
      ),
    );
    await pagina.reload();
    await verificarConteudoDoAcompanhamento(pagina);
    await expect(pagina.locator('html')).toHaveAttribute('data-theme', 'contrast');

    expect((await runAxeWcagAAAApplicable(pagina)).violations).toEqual([]);
    await pagina.setViewportSize({ width: 320, height: 720 });
    await assertReflowContract(pagina);
  });
});
