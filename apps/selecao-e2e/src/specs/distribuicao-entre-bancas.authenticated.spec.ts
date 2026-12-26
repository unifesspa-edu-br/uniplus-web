import { expect, test } from '@playwright/test';
import { conferirFraseVisivelNaTela } from '@uniplus/shared-e2e';
import {
  AVISO_SEM_MODO,
  abrirADistribuicao,
  botaoDoModo,
  janelaDoModo,
  painelDoModo,
  servidorDoModo,
} from '../support/api-do-modo-de-distribuicao';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';

/** A unidade define o modo na aba Bancas do processo publicado; a API é simulada. */

test.describe('Modo de distribuição das pessoas entre as bancas', () => {
  test('define o modo pelo teclado sobre a revisão lida e mostra quem definiu', async ({
    page,
  }) => {
    const servidor = servidorDoModo();
    await abrirADistribuicao(page, servidor);
    await botaoDoModo(page).press('Enter');

    await janelaDoModo(page).getByRole('radio', { name: 'Automática' }).press('Space');
    await janelaDoModo(page).getByRole('button', { name: 'Confirmar' }).press('Enter');

    await expect(janelaDoModo(page)).toBeHidden();
    await expect(painelDoModo(page)).toContainText('Banca de cada pessoa: escolha automática');
    await expect(painelDoModo(page)).toContainText('Definido por Fernanda Teste em');
    await expect(botaoDoModo(page)).toBeFocused();
    expect(servidor.revisoesRecebidas).toEqual(['"0"']);
  });

  test('quando o modo mudou antes, mostra o modo em vigor e grava só com nova confirmação', async ({
    page,
  }) => {
    const servidor = servidorDoModo();
    await abrirADistribuicao(page, servidor);
    await botaoDoModo(page).click();
    Object.assign(servidor, { modo: 'AUTOMATICA', definida: true, revisao: 1 });

    await janelaDoModo(page).locator('label.radio').filter({ hasText: 'Manual' }).click();
    await janelaDoModo(page).getByRole('button', { name: 'Confirmar' }).click();
    await expect(janelaDoModo(page)).toContainText('O modo em vigor agora é «Automático».');
    await janelaDoModo(page).getByRole('button', { name: 'Confirmar' }).click();

    await expect(janelaDoModo(page)).toBeHidden();
    await expect(painelDoModo(page)).toContainText('Banca de cada pessoa: escolha manual');
    expect(servidor.revisoesRecebidas).toEqual(['"0"', '"1"']);
  });

  test('com zoom de 200% o aviso, o botão e a confirmação continuam à vista', async ({ page }) => {
    await abrirADistribuicao(page, servidorDoModo());

    await ampliarPara200PorCento(page);

    await botaoDoModo(page).scrollIntoViewIfNeeded();
    await expect(botaoDoModo(page)).toBeInViewport();
    const aviso = painelDoModo(page).getByText(AVISO_SEM_MODO);
    await aviso.scrollIntoViewIfNeeded();
    await expect(aviso).toBeInViewport();
    await conferirFraseVisivelNaTela(painelDoModo(page), AVISO_SEM_MODO);
    await conferirAcessibilidadeDaTela(page);
    await botaoDoModo(page).press('Enter');
    const confirmar = janelaDoModo(page).getByRole('button', { name: 'Confirmar' });
    await confirmar.scrollIntoViewIfNeeded();
    await expect(confirmar).toBeInViewport();
    await conferirAcessibilidadeDaTela(page);
  });
});
