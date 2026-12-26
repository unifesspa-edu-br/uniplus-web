import { expect, test } from '@playwright/test';
import {
  anexar,
  abrirFormularioComDocumentos,
} from '../support/documentos-da-convocacao-simulados';
import { EscolhaDeDocumentosDaFamilia } from '../support/escolha-de-documentos-da-familia-simulada';
import {
  conferirAcessibilidadeELargura,
  prepararAparelho,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';

const DOCUMENTOS = 'Documentação complementar';
const ESCOLHA = 'RG — Caio Exemplo ou CNH — Marina Exemplo ou CNH — Caio Exemplo';

test('conta a escolha da família que pede mais arquivos que o cadastro de cada pessoa', async ({
  page,
}) => {
  await prepararAparelho(page, '2027-02-03T15:00:00Z');
  await abrirFormularioComDocumentos(page, [], new EscolhaDeDocumentosDaFamilia());
  const ate = TITULOS_DAS_SECOES.indexOf(DOCUMENTOS);
  for (const secao of TITULOS_DAS_SECOES.slice(1, ate + 1))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();

  await expect(page.getByRole('button', { name: 'Marina Exemplo: 1 de 1 enviado' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Caio Exemplo: 1 de 1 enviado' })).toBeVisible();
  await page.getByRole('button', { name: 'Avançar para Declarações finais' }).click();
  const aviso = page.locator('section.alert').filter({ has: page.locator('.alert__title') });
  await expect(aviso.locator('.alert__title')).toHaveText('Falta enviar 1 documento');
  await expect(aviso.locator('li button')).toHaveText([ESCOLHA]);
  await conferirAcessibilidadeELargura(page);

  await anexar(page, 'RG — Caio Exemplo', 'rg-caio.pdf');
  await expect(page.getByRole('button', { name: 'Marina Exemplo: 1 de 1 enviado' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Caio Exemplo: 1 de 1 enviado' })).toBeVisible();
  await expect(aviso.locator('li button')).toHaveCount(0);
  await expect(
    page.getByText(
      'Aguarde a verificação dos documentos obrigatórios para seguir com o formulário.',
    ),
  ).toBeVisible();
  await conferirAcessibilidadeELargura(page);
});
