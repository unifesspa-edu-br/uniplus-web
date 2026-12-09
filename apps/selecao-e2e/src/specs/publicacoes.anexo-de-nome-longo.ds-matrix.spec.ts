import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { CORS_HEADERS, mockarProcesso, prepararARevisao } from '../support/api-da-revisao';
import { EnvioDeAnexosMockado } from '../support/envio-de-anexos';
import { identificadoresDe } from '../support/medicoes-do-passo';
import { responderCatalogos } from '../support/responder';

/**
 * Nome de arquivo longo e sem espaço: o rótulo "Nome do anexo …" e a dica "Baixado como …"
 * repetem esse nome e não têm onde quebrar a não ser dentro da palavra (web#2115, WCAG 1.4.10).
 */
const NOME_DO_ARQUIVO =
  'relacao-de-candidatos-aprovados-na-primeira-chamada-do-processo-seletivo-2027-versao-final-revisada.pdf';
const NOME_DO_ANEXO = NOME_DO_ARQUIVO.replace(/\.pdf$/u, '');

interface Excesso {
  readonly elemento: string;
  readonly sobra: number;
}

async function abrirOFormularioDePublicacao(page: Page, nomeDoProject: string): Promise<void> {
  await prepararARevisao(page, nomeDoProject);
  await responderCatalogos(
    page,
    [
      ['selecao/campos-divulgacao', []],
      ['configuracao/tipos-de-fase', []],
    ],
    CORS_HEADERS,
  );
  await mockarProcesso(page, { status: 'publicado' });
  await new EnvioDeAnexosMockado().instalar(page);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/publicacoes`);
  await page.getByRole('button', { name: 'Publicar documento' }).click();
  await expect(page.locator('sel-anexos-da-publicacao')).toBeVisible();
}

async function escolherOAnexoDeNomeLongo(page: Page): Promise<void> {
  await expect(page.locator('#pub-anexos')).toBeEnabled();
  await page.locator('#pub-anexos').setInputFiles({
    name: NOME_DO_ARQUIVO,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4'),
  });
  await expect(page.getByLabel(`Nome do anexo ${NOME_DO_ARQUIVO}`, { exact: true })).toHaveValue(
    NOME_DO_ANEXO,
  );
}

/**
 * Do rótulo e da dica até a raiz: quem rola na horizontal (a sobra de `scrollWidth` sobre
 * `clientWidth`) e o que de cada texto passa da borda direita do campo.
 */
async function excessosHorizontais(page: Page): Promise<Excesso[]> {
  return page.evaluate(() => {
    const textos = document.querySelectorAll('.pub__nomes .field__label, .pub__nomes .field__hint');
    const excessos: { elemento: string; sobra: number }[] = [];
    for (const texto of Array.from(textos)) {
      const limite = texto.closest('.field')?.getBoundingClientRect().right ?? 0;
      const passou = texto.getBoundingClientRect().right - limite;
      if (passou > 1) excessos.push({ elemento: texto.className, sobra: passou });
      for (let no: Element | null = texto; no; no = no.parentElement) {
        const sobra = no.scrollWidth - no.clientWidth;
        if (sobra > 1) excessos.push({ elemento: no.tagName.toLowerCase(), sobra });
      }
    }
    return excessos;
  });
}

async function conferirQueONomeCabe(page: Page): Promise<void> {
  expect(await excessosHorizontais(page)).toEqual([]);
  // O texto é o mesmo para quem lê: a quebra é só de leiaute.
  await expect(page.getByText(`Baixado como “${NOME_DO_ARQUIVO}”.`)).toBeVisible();
  await expect(page.getByLabel(`Nome do anexo ${NOME_DO_ARQUIVO}`, { exact: true })).toBeVisible();
}

test.describe('Publicação — anexo de nome longo sem espaço, matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await abrirOFormularioDePublicacao(page, testInfo.project.name);
    await escolherOAnexoDeNomeLongo(page);
  });

  test('o rótulo e a dica quebram o nome dentro da área, sem rolagem lateral', async ({ page }) => {
    await conferirQueONomeCabe(page);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('o campo continua nomeado pelo nome completo do arquivo e descrito pela dica', async ({
    page,
  }) => {
    const campo = page.getByRole('textbox', { name: `Nome do anexo ${NOME_DO_ARQUIVO}` });
    await expect(campo).toHaveAccessibleName(`Nome do anexo ${NOME_DO_ARQUIVO}`);
    await expect(campo).toHaveAccessibleDescription(`Baixado como “${NOME_DO_ARQUIVO}”.`);
  });

  test('cabe com o texto ampliado a 200% em 640 px', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 450 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    await conferirQueONomeCabe(page);
  });
});
