import { expect, test, type Page } from '@playwright/test';
import { garantirCadastrosDoRoteiro } from '@uniplus/shared-e2e';
import { criarCampus, lerCampus, removerCampus, type CampusGravado } from '../support/campus-real';
import { PERSONA_DA_CONFIGURACAO, comPagina } from '../support/vocabularios-reais';

const MENSAGEM =
  'A sigla do campus não pode conter espaços internos. Remova os espaços entre os caracteres e envie de novo.';

async function abrirEdicaoDoCampus(pagina: Page, campus: CampusGravado): Promise<void> {
  const botao = pagina.getByRole('button', { name: `Editar campus ${campus.sigla}`, exact: true });
  await expect(pagina.getByRole('heading', { name: 'Campi', level: 2 })).toBeVisible();
  await expect(pagina.locator('.list-state__loading')).toBeHidden();
  while (!(await botao.isVisible())) {
    const proximo = pagina
      .getByRole('navigation', { name: 'Paginação de campi' })
      .getByRole('button', { name: 'Próximo' });
    await expect(proximo).not.toHaveAttribute('aria-disabled', 'true');
    const primeiro = pagina.locator('tr[data-campus-id]').first();
    const idAnterior = await primeiro.getAttribute('data-campus-id');
    await proximo.click();
    await expect(primeiro).not.toHaveAttribute('data-campus-id', idAnterior ?? '');
  }
  await botao.click();
}

test.beforeAll(async () => {
  test.setTimeout(600_000);
  await garantirCadastrosDoRoteiro(PERSONA_DA_CONFIGURACAO);
});

test('a recusa da API por espaço interno aparece junto à sigla sem alterar o campus', async ({
  browser,
}) => {
  const campus = await criarCampus();
  try {
    await comPagina(browser, '/campi', async (pagina) => {
      await abrirEdicaoDoCampus(pagina, campus);
      const formulario = pagina.getByRole('dialog', { name: 'Formulário de campus' });
      const sigla = formulario.locator('input[formcontrolname=sigla]');
      await sigla.fill('MAR\u0085ABA');
      const respostaPendente = pagina.waitForResponse(
        (resposta) =>
          resposta.request().method() === 'PUT' &&
          resposta.url().includes(`/api/configuracao/admin/campi/${campus.id}`),
      );
      await formulario.getByRole('button', { name: 'Salvar campus' }).click();
      const resposta = await respostaPendente;
      expect(resposta.status()).toBe(422);
      expect((await resposta.json()).errors[0]).toMatchObject({
        code: 'uniplus.configuracao.campus.sigla_espaco_interno_invalido',
        field: 'sigla',
        message: MENSAGEM,
      });
      await expect(formulario.locator('#cfg-campus-sigla-erro')).toHaveText(MENSAGEM);
      await expect(sigla).toHaveAttribute('aria-describedby', 'cfg-campus-sigla-erro');
      await expect(sigla).toHaveAttribute('aria-invalid', 'true');
      await expect(formulario).toBeVisible();
    });
    expect((await lerCampus(campus.id)).sigla).toBe(campus.sigla);
  } finally {
    await removerCampus(campus.id);
  }
});
