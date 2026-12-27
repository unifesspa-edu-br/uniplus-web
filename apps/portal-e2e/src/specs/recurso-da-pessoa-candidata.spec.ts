import { expect, test } from '@playwright/test';
import {
  abrirFormulario,
  abrirInscricoes,
  conferirTextoProtegido,
  tabularAte,
} from '../support/recurso-na-tela';
import {
  DADO,
  EXIGENCIA,
  documentoNaoAceito,
  simularRecurso,
} from '../support/recurso-api-simulada';

test('apresenta recurso sem anexo a partir da inscrição enviada', async ({ page }) => {
  const api = await simularRecurso(page);
  await abrirInscricoes(page);
  await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
  await expect(page.getByRole('heading', { name: 'Recursos da inscrição' })).toBeVisible();
  await page.getByRole('link', { name: /^Apresentar recurso ?: .+$/ }).click();
  await page.getByRole('checkbox', { name: 'Classificação (Resultado Final)' }).check();
  const texto = 'Peço a revisão da classificação apresentada no resultado.';
  await page.getByRole('textbox', { name: /Justificativa/ }).fill(texto);
  await page.getByRole('button', { name: 'Enviar recurso', exact: true }).click();
  await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver comprovante', exact: true })).toBeVisible();
  expect(api.envios[0].respostas).toEqual({ [DADO]: texto });
  await conferirTextoProtegido(page, texto);
});

for (const largura of [1280, 320]) {
  test(`apresenta recurso com anexo em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    const api = await simularRecurso(page);
    await abrirFormulario(page);
    await page
      .getByRole('textbox', { name: /Justificativa/ })
      .fill('Peço a revisão da classificação.');
    const documento = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Documento complementar', exact: true }) })
      .last();
    await documento.locator('input[type="file"]').setInputFiles({
      name: 'documento.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('arquivo'),
    });
    await expect(documento.getByText('Arquivo 1 (documento.pdf)', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Enviar recurso', exact: true }).click();
    await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
    expect(api.etapasDoAnexo).toEqual(['iniciar', 'enviar', 'confirmar']);
    expect(api.envios).toHaveLength(1);
  });

  test(`altera o recurso com a versão carregada em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    const api = await simularRecurso(page);
    api.apresentado = true;
    await abrirInscricoes(page);
    await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
    await page.getByRole('link', { name: /^Alterar recurso ?: .+$/ }).click();
    const texto = 'Peço a revisão da classificação atualizada.';
    await page.getByRole('textbox', { name: /Justificativa/ }).fill(texto);
    await page.getByRole('button', { name: 'Enviar alteração', exact: true }).click();
    await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
    expect(api.ifMatch).toBe('"v1"');
    expect(api.envios[0].respostas).toEqual({ [DADO]: texto });
  });

  test(`consulta comprovante e troca de versão em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    const api = await simularRecurso(page);
    api.apresentado = true;
    await abrirInscricoes(page);
    await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
    await page.getByRole('link', { name: /^Ver comprovante ?: .+$/ }).click();
    await expect(
      page.getByText('Esta versão foi substituída por outra mais recente.'),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Versão 2', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Versão 2', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByText('Esta versão foi substituída por outra mais recente.')).toHaveCount(
      0,
    );
    await expect(page.getByRole('button', { name: 'Imprimir comprovante' })).toBeVisible();
  });
}

test('mantém o texto quando a API recusa o envio fora do prazo', async ({ page }) => {
  const api = await simularRecurso(page);
  api.recusa = {
    code: 'uniplus.selecao.recurso.fora_do_prazo',
    detail: 'O prazo do recurso terminou.',
  };
  await abrirFormulario(page);
  const texto = 'Peço a revisão da classificação apresentada no resultado.';
  const campo = page.getByRole('textbox', { name: /Justificativa/ });
  await campo.fill(texto);
  await page.getByRole('button', { name: 'Enviar recurso', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'O prazo do recurso terminou.' }),
  ).toBeVisible();
  await expect(campo).toHaveValue(texto);
});

test('mostra a recusa no documento não aceito e preserva o texto', async ({ page }) => {
  const api = await simularRecurso(page);
  api.documentosNaoAceitos.push(documentoNaoAceito);
  api.recusa = {
    code: 'uniplus.selecao.recurso.documento_indeferido_nao_anexado',
    detail: 'Anexe novamente o comprovante de renda.',
    field: `documentos.${EXIGENCIA}`,
  };
  await abrirFormulario(page);
  await expect(page.getByRole('heading', { name: 'Documentos opcionais' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Documentos não aceitos' })).toBeVisible();
  await expect(page.getByText(/obrigatórios quando você contesta/)).toBeVisible();
  const campo = page.getByRole('textbox', { name: /Justificativa/ });
  const texto = 'Peço a revisão da análise do documento apresentado.';
  await campo.fill(texto);
  await page.getByRole('button', { name: 'Enviar recurso', exact: true }).click();
  const documento = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Comprovante de renda', exact: true }) })
    .last();
  await expect(documento).toContainText('Anexe novamente o comprovante de renda.');
  await expect(campo).toHaveValue(texto);
});

test('baixa documento no comprovante depois do prazo', async ({ page }) => {
  const api = await simularRecurso(page);
  api.apresentado = true;
  api.prazoEncerrado = true;
  await abrirInscricoes(page);
  await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
  await page.getByRole('link', { name: /^Ver comprovante ?: .+$/ }).click();
  const baixar = page.getByRole('button', { name: 'Baixar Arquivo 1 de Documento complementar' });
  const arquivo = page.waitForEvent('download');
  await baixar.click();
  expect((await arquivo).suggestedFilename()).toBe('arquivo.pdf');
  expect(api.acessos).toBe(1);
  await expect(page.getByRole('button', { name: /Enviar|Excluir|Trocar/ })).toHaveCount(0);
});

test('pede confirmação ao sair com texto não enviado', async ({ page }) => {
  await simularRecurso(page);
  await abrirFormulario(page);
  await page
    .getByRole('textbox', { name: /Justificativa/ })
    .fill('Peço a revisão da classificação apresentada.');
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Minhas inscrições' })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Sair sem enviar o recurso?' })).toBeVisible();
});

test('percorre o caminho principal por teclado em 320 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularRecurso(page);
  await abrirInscricoes(page);
  const recursos = page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ });
  await tabularAte(page, recursos);
  await page.keyboard.press('Enter');
  const apresentar = page.getByRole('link', { name: /^Apresentar recurso ?: .+$/ });
  await tabularAte(page, apresentar);
  await page.keyboard.press('Enter');
  const decisao = page.getByRole('checkbox', { name: 'Classificação (Resultado Final)' });
  await tabularAte(page, decisao);
  await page.keyboard.press('Space');
  const campo = page.getByRole('textbox', { name: /Justificativa/ });
  await tabularAte(page, campo);
  await page.keyboard.type('Peço a revisão da classificação apresentada no resultado.');
  const enviar = page.getByRole('button', { name: 'Enviar recurso', exact: true });
  await tabularAte(page, enviar);
  const largura = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(largura).toBeLessThanOrEqual(0);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
});
