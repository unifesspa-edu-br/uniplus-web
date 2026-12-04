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
    .getByText('Li e aceito o termo de responsabilidade, versão', { exact: false })
    .click();
  await janela(page).getByRole('button', { name: 'Aceitar e continuar' }).click();
}

export async function capturar(page: Page, info: TestInfo, estado: string): Promise<void> {
  const largura = info.project.name.split('-').at(-1);
  const destino = `tmp/playwright/aceite-do-termo/${largura}-${estado}`;
  await page.screenshot({ path: `${destino}-pagina.png`, fullPage: true });
  await janela(page).screenshot({ path: `${destino}-janela.png` });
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
      - term: Resumo do texto (SHA-256)
      - definition:
        - code: /a{64}/
      - region "Texto do termo de responsabilidade, versão 1": /Cláusula 1 — Finalidade.*/
      - checkbox "Li e aceito o termo de responsabilidade, versão 1."
      - text: Li e aceito o termo de responsabilidade, versão 1.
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
  await expect(dialogo.getByRole('region', { name: /Texto do termo/ })).toBeFocused();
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
