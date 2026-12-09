import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  anexarArquivoDeNomeLongo,
  ARQUIVO_DE_NOME_LONGO,
  ROTULO_DO_ANEXO,
  NOME_SEM_EXTENSAO,
  DICA_DO_ANEXO,
  SELETOR_DA_ENTRADA,
  SELETOR_DO_RESUMO,
  SELETOR_DA_RECUSA,
  campoDoAnexo,
  conferirExcessosHorizontais,
  conferirQueONomeLongoCabe,
} from '../support/anexo-de-nome-longo';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { abrirPublicacoes } from '../support/publicacoes';
import { EnvioDeAnexosMockado } from '../support/envio-de-anexos';
import { identificadoresDe } from '../support/medicoes-do-passo';

async function abrirOFormularioDePublicacao(page: Page, nomeDoProject: string): Promise<void> {
  await abrirPublicacoes(page, nomeDoProject, () => new EnvioDeAnexosMockado().instalar(page));
  await page.getByRole('button', { name: 'Publicar documento' }).click();
  await expect(page.locator('sel-anexos-da-publicacao')).toBeVisible();
}

test.describe('Publicação — anexo de nome longo sem espaço, matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await abrirOFormularioDePublicacao(page, testInfo.project.name);
    await anexarArquivoDeNomeLongo(page);
  });

  test('o rótulo e a dica quebram o nome dentro da área, também com o texto a 200%', async ({
    page,
  }) => {
    await conferirQueONomeLongoCabe(page);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    await ampliarPara200PorCento(page);
    await conferirQueONomeLongoCabe(page);
  });

  test('o campo continua nomeado pelo nome completo do arquivo e descrito pela dica', async ({
    page,
  }) => {
    const campo = page.getByRole('textbox', { name: ROTULO_DO_ANEXO });
    await expect(campo).toHaveAccessibleName(ROTULO_DO_ANEXO);
    await expect(campo).toHaveAccessibleDescription(DICA_DO_ANEXO);
  });

  test('o resumo de pendências acomoda o nome do arquivo', async ({ page }) => {
    await campoDoAnexo(page).fill('');
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    await expect(
      page.locator(SELETOR_DO_RESUMO).filter({
        hasText: `Anexo ${ARQUIVO_DE_NOME_LONGO}: Informe o nome do anexo.`,
      }),
    ).toBeVisible();
    await conferirExcessosHorizontais(page);
  });

  test('a recusa acomoda o nome longo do arquivo', async ({ page }) => {
    const nome = `${NOME_SEM_EXTENSAO}.txt`;
    await page.locator(SELETOR_DA_ENTRADA).setInputFiles({
      name: nome,
      mimeType: 'text/plain',
      buffer: Buffer.from('Arquivo recusado'),
    });
    await expect(
      page.locator(SELETOR_DA_RECUSA).filter({
        hasText: `${nome}: Este arquivo não está em um formato aceito.`,
      }),
    ).toBeVisible();
    await conferirExcessosHorizontais(page);
  });
});
