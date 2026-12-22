import * as path from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA } from '@uniplus/shared-e2e';
import { elementosAlemDaJanela } from './elementos-alem-da-janela';
import { keycloakLogin } from './keycloak-login';
import { PERSONA } from './persona-da-inscricao';
import { PRAZO_ID, PROCESSO_ID_DO_RECURSO } from './recurso-respostas-simuladas';

export const CAMINHO_DOS_RECURSOS = `/inscricao/${PROCESSO_ID_DO_RECURSO}/recursos`;
export const CAMINHO_DO_RECURSO = `${CAMINHO_DOS_RECURSOS}/${PRAZO_ID}`;
export const CAMINHO_DO_COMPROVANTE = `${CAMINHO_DO_RECURSO}/versoes/1`;

/** A tela pedida, com o login real; a rota é protegida e a volta do login cai nela. */
export async function entrarEm(page: Page, caminho: string): Promise<void> {
  await page.goto(caminho);
  await keycloakLogin(page, PERSONA.usuario, PERSONA.senha, {
    expectRedirectTo: new RegExp(`${caminho}$`),
  });
}

export function campoDaJustificativa(page: Page): Locator {
  return page.getByRole('textbox', { name: /Justificativa/ });
}

export function botaoDeEnviar(page: Page): Locator {
  return page.getByRole('button', { name: /^Enviar (recurso|alteração)$/ });
}

/** Leva o foco ao elemento só com a tecla Tab, como quem não usa o mouse. */
export async function tabularAte(page: Page, alvo: Locator): Promise<void> {
  await expect(alvo).toBeVisible();
  const comFoco = () => alvo.evaluate((elemento) => elemento === document.activeElement);
  for (let passos = 0; passos < 120 && !(await comFoco()); passos++) {
    await page.keyboard.press('Tab');
  }
  await expect(alvo).toBeFocused();
  await conferirFocoVisivel(alvo);
}

/** O contorno do foco aparece no elemento ou, na caixa de marcação, no desenho ao lado dele. */
export async function conferirFocoVisivel(alvo: Locator): Promise<void> {
  const visivel = await alvo.evaluate((elemento) =>
    [elemento, elemento.nextElementSibling].some((candidato) => {
      if (!candidato) return false;
      const { outlineStyle, outlineWidth, boxShadow } = getComputedStyle(candidato);
      return (outlineStyle !== 'none' && outlineWidth !== '0px') || boxShadow !== 'none';
    }),
  );
  expect(visivel, 'o foco é visível').toBe(true);
}

/** O texto digitado não vai ao endereço nem ao que o navegador guarda. */
export async function conferirTextoSoNaTela(page: Page, texto: string): Promise<void> {
  const guardado = await page.evaluate(() =>
    JSON.stringify([location.href, history.state, { ...localStorage }, { ...sessionStorage }]),
  );
  expect(decodeURIComponent(page.url())).not.toContain(texto);
  expect(guardado).not.toContain(texto);
  expect(decodeURIComponent(guardado)).not.toContain(texto);
}

export async function conferirSemViolacaoDeAcessibilidade(page: Page): Promise<void> {
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
}

/** Nem a página, nem a área que rola por dentro dela, passam da largura da tela. */
export async function conferirSemRolagemHorizontal(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toEqual([]);
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  const sobra = await page
    .locator('.portal-scroll')
    .evaluate((area) => area.scrollWidth - area.clientWidth);
  expect(sobra).toBeLessThanOrEqual(0);
}

/** A página rola por dentro: a altura da aba cresce o bastante para a captura trazer tudo. */
export async function capturar(page: Page, nome: string): Promise<void> {
  const original = page.viewportSize() ?? { width: 1280, height: 720 };
  const escondido = await page
    .locator('.portal-scroll')
    .evaluate((area) => area.scrollHeight - area.clientHeight);
  await page.setViewportSize({ ...original, height: original.height + escondido });
  await page.screenshot({ path: path.join('test-output', 'recurso', `${nome}.png`) });
  await page.setViewportSize(original);
}

/** Nenhum elemento em volta do fim do comprovante prende o conteúdo numa rolagem própria. */
export async function conferirImpressaoSemCorte(ultimo: Locator): Promise<void> {
  const cortam = await ultimo.evaluate((elemento) => {
    const nomes: string[] = [];
    for (let atual = elemento.parentElement; atual; atual = atual.parentElement) {
      const { overflowY } = getComputedStyle(atual);
      if (overflowY !== 'visible' && atual.scrollHeight > atual.clientHeight + 1)
        nomes.push(`${atual.tagName.toLowerCase()}.${atual.className}`);
    }
    return nomes;
  });
  expect(cortam).toEqual([]);
}

/** Só o Chromium gera PDF; serve para a conferência visual das folhas. */
export async function gravarPdf(page: Page, navegador: string): Promise<void> {
  if (navegador !== 'chromium') return;
  await page.pdf({ path: path.join('test-output', 'recurso', 'comprovante.pdf'), format: 'A4' });
}
