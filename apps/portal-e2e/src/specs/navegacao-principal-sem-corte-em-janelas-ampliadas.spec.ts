import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin, resetPasswords } from '../support/keycloak-login';
import { simularMinhasInscricoes } from '../support/minhas-inscricoes-simuladas';
import { registrarRotaDeModelos } from '../support/modelos-de-documentos-simulados';
import {
  retirarSimulacaoDeAutenticacaoSemSessao,
  simularServicos,
} from '../support/servicos-simulados-sem-login';

const JANELAS = [
  { monitor: '1280x1024', ampliacao: 400, width: 320, height: 256 },
  { monitor: '1366x768', ampliacao: 100, width: 1366, height: 768 },
  { monitor: '1366x768', ampliacao: 175, width: 780, height: 438 },
  { monitor: '1366x768', ampliacao: 200, width: 683, height: 384 },
  { monitor: '1366x768', ampliacao: 400, width: 341, height: 192 },
  { monitor: '1920x1080', ampliacao: 100, width: 1920, height: 1080 },
  { monitor: '1920x1080', ampliacao: 175, width: 1097, height: 617 },
  { monitor: '1920x1080', ampliacao: 200, width: 960, height: 540 },
  { monitor: '1920x1080', ampliacao: 400, width: 480, height: 270 },
];
const OPCOES = [
  { nome: 'Editais', destino: '/processos' },
  { nome: 'Modelos de documentos', destino: '/modelos-de-documentos' },
  { nome: 'Minhas inscrições', destino: '/inscricao' },
  { nome: 'Meus agendamentos', destino: '/meus-agendamentos' },
] as const;
type Opcao = (typeof OPCOES)[number];

async function prepararServicos(page: Page, autenticada: boolean): Promise<void> {
  await simularServicos(page);
  await simularMinhasInscricoes(page, []);
  await registrarRotaDeModelos(page, { status: 200, resposta: [] });
  if (autenticada) {
    await retirarSimulacaoDeAutenticacaoSemSessao(page);
    await page.goto('/inscricao');
    await keycloakLogin(page, 'candidato', SENHA_DAS_PERSONAS, {
      expectRedirectTo: /^https?:\/\/[^/]+\/inscricao(?:[?#]|$)/,
    });
  }
  await page.goto('/processos');
}

function barra(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Navegação principal' });
}

async function medirDimensoes(link: Locator) {
  return link.evaluate((elemento) => {
    const limitesDaBarra = elemento.parentElement?.getBoundingClientRect();
    const caixa = elemento.getBoundingClientRect();
    const texto = document.createRange();
    texto.selectNodeContents(elemento);
    return {
      barra: limitesDaBarra?.toJSON(),
      caixa: caixa.toJSON(),
      texto: texto.getBoundingClientRect().toJSON(),
    };
  });
}

async function conferirDimensoes(link: Locator): Promise<void> {
  await expect(link).toBeVisible();
  const limites = await medirDimensoes(link);
  expect(limites.barra.height).toBeGreaterThan(0);
  expect(limites.caixa.height).toBeGreaterThan(0);
  for (const caixa of [limites.caixa, limites.texto]) {
    expect(caixa.top).toBeGreaterThanOrEqual(limites.barra.top - 1);
    expect(caixa.bottom).toBeLessThanOrEqual(limites.barra.bottom + 1);
    expect(caixa.left).toBeGreaterThanOrEqual(limites.barra.left - 1);
    expect(caixa.right).toBeLessThanOrEqual(limites.barra.right + 1);
  }
}

async function conferirRolagem(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toEqual([]);
  const navegacao = await barra(page).evaluate((elemento) => ({
    largura: elemento.clientWidth,
    conteudo: elemento.scrollWidth,
  }));
  expect(navegacao.conteudo).toBeLessThanOrEqual(navegacao.largura);
}

async function conferirVisibilidade(link: Locator): Promise<void> {
  const foraDaJanela = await link.evaluate((elemento) => {
    const caixa = elemento.getBoundingClientRect();
    return caixa.top < 0 || caixa.bottom > window.innerHeight;
  });
  if (foraDaJanela) await link.scrollIntoViewIfNeeded();
  await expect(link).toBeInViewport({ ratio: 1 });
  expect(await pontosEstaoVisiveis(link)).toBe(true);
}

async function pontosEstaoVisiveis(link: Locator): Promise<boolean> {
  return link.evaluate((elemento) => {
    const caixa = elemento.getBoundingClientRect();
    const pontos = [
      [caixa.left + caixa.width / 2, caixa.top + caixa.height / 2],
      [caixa.left + 2, caixa.top + 2],
      [caixa.right - 2, caixa.top + 2],
      [caixa.left + 2, caixa.bottom - 2],
      [caixa.right - 2, caixa.bottom - 2],
    ];
    return pontos.every(([horizontal, vertical]) => {
      const encontrado = document.elementFromPoint(horizontal, vertical);
      return encontrado !== null && elemento.contains(encontrado);
    });
  });
}

async function conferirUmaLinha(links: Locator): Promise<void> {
  const posicoes = await links.evaluateAll((elementos) =>
    elementos.map((elemento) => elemento.getBoundingClientRect().top),
  );
  expect(Math.max(...posicoes) - Math.min(...posicoes)).toBeLessThanOrEqual(1);
}

async function avancarAteOpcao(page: Page, link: Locator): Promise<void> {
  await page.locator('.topbar__titles').focus();
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    await page.keyboard.press('Tab');
    if (await link.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  throw new Error('A opção não recebeu foco pela tecla Tab');
}

async function acionarOpcao(page: Page, opcao: Opcao, teclado: boolean): Promise<void> {
  const outraOpcao = OPCOES.find((item) => item.destino !== opcao.destino);
  if (!outraOpcao) throw new Error('Não há outra opção para iniciar a navegação');
  await barra(page).getByRole('link', { name: outraOpcao.nome, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${outraOpcao.destino}$`));
  const link = barra(page).getByRole('link', { name: opcao.nome, exact: true });
  if (teclado) {
    await avancarAteOpcao(page, link);
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
  } else await link.click();
  await expect(page).toHaveURL(new RegExp(`${opcao.destino}$`));
}

async function conferirOpcoes(
  page: Page,
  opcoes: readonly Opcao[],
  umaLinha: boolean,
): Promise<void> {
  const navegacao = barra(page);
  await conferirLinks(navegacao, opcoes);
  await conferirRolagem(page);
  if (umaLinha) await conferirUmaLinha(navegacao.getByRole('link'));
  for (const opcao of opcoes) {
    await acionarOpcao(page, opcao, true);
    await acionarOpcao(page, opcao, false);
  }
}

async function conferirLinks(navegacao: Locator, opcoes: readonly Opcao[]): Promise<void> {
  for (const opcao of opcoes) {
    const link = navegacao.getByRole('link', { name: opcao.nome, exact: true });
    await conferirVisibilidade(link);
    await conferirDimensoes(link);
  }
}

test.beforeAll(async () => {
  await resetPasswords([{ username: 'candidato', password: SENHA_DAS_PERSONAS }]);
});

for (const janela of JANELAS) {
  for (const autenticada of [false, true]) {
    const sessao = autenticada ? 'com sessão de candidato' : 'sem sessão';
    const opcoes = autenticada ? OPCOES : OPCOES.slice(0, 2);
    test(`navegação ${sessao} em ${janela.monitor} a ${janela.ampliacao}%`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: janela.width, height: janela.height });
      await prepararServicos(page, autenticada);
      // A contagem exata também garante que quem não entrou não vê as próprias inscrições.
      await expect(barra(page).getByRole('link')).toHaveCount(opcoes.length);
      await conferirOpcoes(page, opcoes, janela.ampliacao === 100);
    });
  }
}
