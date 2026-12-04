import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from './keycloak-login';

export const TITULO = 'Termo de Confidencialidade e Responsabilidade';
export const CONTINUAR = 'Continuar sem as ações do perfil protegido';

export function janela(page: Page) {
  return page.getByRole('dialog', { name: TITULO });
}

export async function entrar(page: Page): Promise<void> {
  await page.goto('/inscricao');
  await keycloakLogin(page, 'candidato', SENHA_DAS_PERSONAS, {
    expectRedirectTo: /^https?:\/\/[^/]+\/inscricao(?:[?#]|$)/,
  });
  // A janela abre depois que a sessão carrega e a consulta das pendências responde.
  await expect(janela(page)).toBeVisible({ timeout: 15_000 });
}

export async function aceitar(page: Page): Promise<void> {
  await janela(page)
    .getByText('Li e aceito o termo de confidencialidade e responsabilidade, versão', {
      exact: false,
    })
    .click();
  await janela(page).getByRole('button', { name: 'Aceitar e continuar' }).click();
}

export async function capturar(page: Page, info: TestInfo, estado: string): Promise<void> {
  const largura = info.project.name.split('-').at(-1);
  const destino = `tmp/playwright/aceite-do-termo/${largura}-${estado}`;
  await page.screenshot({ path: `${destino}-pagina.png`, fullPage: true });
  await janela(page).screenshot({ path: `${destino}-janela.png` });
}

export async function capturarTrechosDoTermo(page: Page, info: TestInfo): Promise<void> {
  const largura = info.project.name.split('-').at(-1);
  const destino = `tmp/playwright/aceite-do-termo/${largura}`;
  const dialogo = janela(page);
  const regiao = dialogo.getByRole('region', { name: /Texto do termo/ });
  await regiao.evaluate((elemento) => elemento.scrollTo({ top: elemento.scrollHeight }));
  await expect(regiao).toContainText('Cláusula 8');
  await dialogo.screenshot({ path: `${destino}-rolada-ate-o-fim-janela.png` });
}

export async function capturarTelaBaixa(page: Page, info: TestInfo): Promise<void> {
  const tamanho = page.viewportSize();
  const destino = `tmp/playwright/aceite-do-termo/${info.project.name}-${tamanho?.width}x${tamanho?.height}`;
  await page.screenshot({ path: `${destino}-pagina.png` });
  await janela(page).screenshot({ path: `${destino}-janela.png` });
}

export async function conferirAceitePeloTeclado(page: Page): Promise<void> {
  const aceitar = janela(page).getByRole('button', { name: 'Aceitar e continuar' });
  const continuarSem = janela(page).getByRole('button', { name: /Continuar sem as ações/ });
  await janela(page).getByRole('button', { name: 'Fechar' }).focus();
  await avancarAte(page, aceitar);
  await expect(aceitar).toBeInViewport();
  await expect(aceitar).toHaveCSS('outline-style', /^(?!none)/);
  await avancarAte(page, continuarSem);
  await expect(continuarSem).toBeInViewport();
  await expect(continuarSem).toHaveCSS('outline-style', /^(?!none)/);
}

async function avancarAte(page: Page, alvo: Locator): Promise<void> {
  for (let passo = 0; passo < 8 && !(await alvo.evaluate(estaComOFoco)); passo++) {
    await page.keyboard.press('Tab');
    expect(await janela(page).evaluate((dialogo) => dialogo.contains(document.activeElement))).toBe(
      true,
    );
  }
  await expect(alvo).toBeFocused();
}

export const ORDEM_DO_TERMO = `
    - dialog "Termo de Confidencialidade e Responsabilidade":
      - heading "Termo de Confidencialidade e Responsabilidade" [level=3]
      - button "Fechar": ×
      - paragraph: "Perfil protegido: Perfil de teste"
      - term: Versão
      - definition: /1, publicada em .*/
      - term: Ato de aprovação
      - definition: Resolução fictícia nº 1
      - term: Código de verificação do texto
      - definition:
        - paragraph: Identifica o texto exato deste termo. Quem aceita o termo aceita o texto com este código.
        - code: /(a{8} ){7}a{8}/
        - button "Copiar código do texto do termo": Copiar código
        - status
      - region "Texto do termo de confidencialidade e responsabilidade, versão 1":
        - heading "Cláusula 1 — Finalidade" [level=4]
        - region "Tabela do texto, role para ver todas as colunas"
        - note
      - checkbox "Li e aceito o termo de confidencialidade e responsabilidade, versão 1."
      - text: Li e aceito o termo de confidencialidade e responsabilidade, versão 1.
      - button "Aceitar e continuar"
      - button "Continuar sem as ações do perfil protegido"
  `;

export async function conferirVoltaDoFoco(page: Page): Promise<void> {
  const dialogo = janela(page);
  const fechar = dialogo.getByRole('button', { name: 'Fechar' });
  await expect(fechar).toBeFocused();
  await percorrerAteContinuar(page);
  await andarAte(page, 'Tab', fechar);
  await expect(fechar).toHaveCSS('outline-style', /^(?!none)/);
  await andarAte(page, 'Shift+Tab', dialogo.getByRole('button', { name: CONTINUAR }));
}

/** O foco nunca cai na página por trás: depois da ponta ele passa pela barra do navegador e entra pela outra ponta. */
async function andarAte(page: Page, tecla: 'Tab' | 'Shift+Tab', alvo: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 3 && !(await alvo.evaluate(estaComOFoco)); tentativa++) {
    await page.keyboard.press(tecla);
    expect(await page.evaluate(focoForaDaPaginaPorTras)).toBe(true);
  }
  await expect(alvo).toBeFocused();
}

const estaComOFoco = (elemento: Element): boolean => elemento === document.activeElement;

const focoForaDaPaginaPorTras = (): boolean => {
  const ativo = document.activeElement;
  return ativo === null || ativo === document.body || ativo.closest('dialog') !== null;
};

async function percorrerAteContinuar(page: Page): Promise<void> {
  const dialogo = janela(page);
  await page.keyboard.press('Tab');
  await expect(
    dialogo.getByRole('button', { name: 'Copiar código do texto do termo' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialogo.getByRole('region', { name: /Texto do termo/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialogo.getByRole('region', { name: /Tabela do texto/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialogo.getByRole('checkbox')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialogo.getByRole('button', { name: 'Aceitar e continuar' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialogo.getByRole('button', { name: CONTINUAR })).toBeFocused();
}

export async function guardarFocoAnterior(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const abrir = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      (window as unknown as { focoAnterior: Element | null }).focoAnterior = document.activeElement;
      abrir.call(this);
    };
  });
}

export async function conferirFocoRestaurado(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.activeElement ===
          (window as unknown as { focoAnterior: Element | null }).focoAnterior,
      ),
    )
    .toBe(true);
}
