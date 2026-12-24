import { expect, type Page, test } from '@playwright/test';
import { UNIDADE_CEPS, UNIDADE_CGA } from '../fixtures/cenario-da-unidade-da-fase';
import { etapaDoServidor } from '../fixtures/cronograma-do-servidor';
import { novoServidorDasBancas, type ServidorDasBancas } from '../support/api-das-bancas';
import {
  abrirAEtapa,
  abrirAFase,
  abrirOCronogramaDasBancas,
  conferirAcessibilidadeDaTela,
  gravarOCronograma,
  reabrirOCronograma,
} from '../support/passo-das-bancas';
import { CORS } from '../support/api-da-unidade-da-fase';
import { responder } from '../support/responder';

/**
 * A unidade que cuida das bancas de uma etapa: sem escolha vale a da fase, a escolha segue no
 * comando de gravação e a escolha guardada aparece quando a etapa é reaberta.
 *
 * O login usa o Keycloak local preparado; o processo e as respostas são servidos por rota.
 */

const CAMPO = 'Unidade que cuida das bancas';
const ROTULO_DA_CGA = `${UNIDADE_CGA.sigla} — ${UNIDADE_CGA.nome}`;

/** O cadastro de unidades entra depois do servidor das bancas, e a tela é relida com ele. */
async function abrirAEtapaComUnidades(
  page: Page,
  testInfo: Parameters<typeof reabrirOCronograma>[1],
  servidor: ServidorDasBancas,
): Promise<void> {
  await abrirOCronogramaDasBancas(page, testInfo, servidor);
  await responder(page, /\/api\/organizacao\/unidades(\?.*)?$/, [UNIDADE_CEPS, UNIDADE_CGA], CORS);
  await reabrirOCronograma(page, testInfo);
  await abrirAFase(page);
  await abrirAEtapa(page);
}

test.describe('Unidade que cuida das bancas da etapa — matriz DS @ds', () => {
  test('a unidade escolhida pela sigla segue na gravação e avisa da permissão', async ({
    page,
  }, testInfo) => {
    const servidor = novoServidorDasBancas();
    await abrirAEtapaComUnidades(page, testInfo, servidor);
    const campo = page.getByRole('combobox', { name: CAMPO });
    await expect(page.getByText(/Sem informar, .*a unidade da fase/)).toBeVisible();

    await campo.click();
    await campo.fill(UNIDADE_CGA.sigla);
    // A mesma unidade é opção do campo nativo da unidade responsável pela fase.
    await page.getByRole('listbox').getByRole('option', { name: ROTULO_DA_CGA }).click();

    await expect(campo).toHaveValue(ROTULO_DA_CGA);
    await expect(page.getByText(/precisa de permissão na unidade\s+nova/)).toBeVisible();
    await conferirAcessibilidadeDaTela(page);

    await gravarOCronograma(page, servidor);
    expect(servidor.etapasEnviadas.at(-1)?.[0].unidadeDasBancasId).toBe(UNIDADE_CGA.id);
  });

  test('a unidade guardada aparece ao reabrir a etapa e segue na gravação', async ({
    page,
  }, testInfo) => {
    const servidor = novoServidorDasBancas({
      etapa: {
        ...etapaDoServidor({ identificacao: { faseCodigo: 'COLETA_INSCRICAO' } }),
        unidadeDasBancas: {
          origemId: UNIDADE_CGA.id,
          sigla: UNIDADE_CGA.sigla,
          nome: UNIDADE_CGA.nome,
        },
      },
    });
    await abrirAEtapaComUnidades(page, testInfo, servidor);

    await expect(page.getByRole('combobox', { name: CAMPO })).toHaveValue(ROTULO_DA_CGA);
    await expect(page.getByText(/precisa de permissão na unidade\s+nova/)).toHaveCount(0);

    await gravarOCronograma(page, servidor);
    expect(servidor.etapasEnviadas.at(-1)?.[0].unidadeDasBancasId).toBe(UNIDADE_CGA.id);
  });
});
