import { expect, test } from '@playwright/test';
import { ampliarPara200PorCento } from '../support/ampliacao';
import {
  abrirAComposicao,
  avisos,
  botaoDoVice,
  botaoGeral,
  botaoSubstituir,
  composicaoNaTela,
  DIOGO,
  enviarASubstituicao,
  ISABELLA,
  janela,
  MARLENE,
  preencherPeriodoEMotivo,
  RENATO,
  servidorDasSubstituicoes,
  substituicao,
  substituidaNaJanela,
  substitutaNaJanela,
  tabelaDasSubstituicoes,
} from '../support/api-das-substituicoes';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';

/**
 * Registro, pela tela, da substituição de titulares da banca (UNI-REQ-0276, 0648 e 0649), com a
 * API simulada e o Keycloak do ambiente local preparado. A hora de referência é a da consulta.
 */

const AVISO_DO_VICE =
  'Falta registrar quem ocupa o lugar do vice. Diogo Teste substitui a presidência, e o lugar ' +
  'de vice está sem substituto de 08/02/2027 às 08:00 a 10/02/2027 às 18:00. Sem esse ' +
  'registro, uma pessoa a menos vota.';
const SEM_VICE =
  'A banca não tem vice disponível: enquanto a presidência estiver ausente, ninguém preside ' +
  'até a unidade trocar a designação.';
const SEM_PRESIDENCIA_E_SEM_VICE =
  'Esta banca está sem presidência e sem vice. Enquanto for assim, ninguém pode passar a outra ' +
  'pessoa o trabalho de quem sair.';
const PERIODO_ENVIADO = {
  inicio: '2027-02-08T08:00:00-03:00',
  fim: '2027-02-10T18:00:00-03:00',
  motivo: 'Afastamento',
};
const TODOS = [MARLENE, DIOGO, RENATO, ISABELLA];

test.describe('Substituição de titulares da banca', () => {
  test('integrante comum é substituído por suplente e consta com a função dele', async ({
    page,
  }) => {
    const servidor = servidorDasSubstituicoes(TODOS);
    await abrirAComposicao(page, servidor);
    const abridor = botaoSubstituir(page, RENATO.nome);

    await abridor.press('Enter');
    await expect(janela(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
    await expect(substituidaNaJanela(page)).toHaveValue(RENATO.id);
    await expect(substitutaNaJanela(page).getByRole('option')).toHaveText([
      'Escolha a pessoa',
      'Isabella Teste (Integrante, Suplente)',
    ]);
    await substitutaNaJanela(page).selectOption(ISABELLA.id);
    await preencherPeriodoEMotivo(page);
    await enviarASubstituicao(page);

    expect(servidor.pedidos).toEqual([
      {
        designacaoSubstituidaId: RENATO.id,
        designacaoSubstitutaId: ISABELLA.id,
        ...PERIODO_ENVIADO,
      },
    ]);
    const linha = tabelaDasSubstituicoes(page).getByRole('row', { name: /Renato Teste/ });
    await expect(linha.getByRole('cell', { name: 'Integrante', exact: true })).toBeVisible();
    await expect(abridor).toBeFocused();
  });

  test('depois do vice na presidência, o aviso oferece o segundo registro e some ao registrar', async ({
    page,
  }) => {
    const servidor = servidorDasSubstituicoes(TODOS);
    await abrirAComposicao(page, servidor);
    // A marca mostra que a região anunciada é a mesma antes e depois, e não uma recriada.
    await avisos(page).evaluate((regiao) => regiao.setAttribute('data-ja-estava', 'sim'));
    await expect(avisos(page)).toBeEmpty();

    await botaoSubstituir(page, MARLENE.nome).click();
    await expect(substitutaNaJanela(page).getByRole('option')).toHaveText([
      'Escolha a pessoa',
      'Diogo Teste (Vice-presidência, Titular)',
    ]);
    await substitutaNaJanela(page).selectOption(DIOGO.id);
    await preencherPeriodoEMotivo(page);
    await enviarASubstituicao(page);

    await expect(avisos(page)).toContainText(AVISO_DO_VICE);
    await expect(avisos(page)).toHaveAttribute('data-ja-estava', 'sim');
    await expect(avisos(page).getByRole('button')).toHaveCount(0);

    await botaoDoVice(page).press('Enter');
    await expect(janela(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(botaoDoVice(page)).toBeFocused();

    await botaoDoVice(page).press('Enter');
    await expect(substituidaNaJanela(page)).toHaveValue(DIOGO.id);
    await expect(janela(page).getByLabel('Início da substituição')).toHaveValue('2027-02-08T08:00');
    await expect(janela(page).getByLabel('Fim da substituição')).toHaveValue('2027-02-10T18:00');
    await expect(janela(page).getByLabel('Motivo')).toHaveValue('');
    await substitutaNaJanela(page).selectOption(ISABELLA.id);
    await janela(page).getByLabel('Motivo').fill('Afastamento');
    await enviarASubstituicao(page);

    expect(servidor.pedidos[1]).toEqual({
      designacaoSubstituidaId: DIOGO.id,
      designacaoSubstitutaId: ISABELLA.id,
      ...PERIODO_ENVIADO,
    });
    await expect(avisos(page)).toBeEmpty();
    await expect(botaoDoVice(page)).toHaveCount(0);
    // O botão que abriu a janela saiu da tela: o foco não pode ficar solto no início da página.
    await expect(
      page.locator('sel-banca-do-processo').getByRole('button', { name: /\(aberta\)/ }),
    ).toBeFocused();
  });

  test('a presidência volta antes: a confirmação avisa que o lugar do vice segue substituído', async ({
    page,
  }) => {
    const servidor = servidorDasSubstituicoes(
      TODOS,
      [substituicao(MARLENE, DIOGO), substituicao(DIOGO, ISABELLA)],
      '2027-02-09T12:00:00Z',
    );
    await abrirAComposicao(page, servidor);

    await page.getByRole('button', { name: /a substituição de Marlene Teste/ }).click();

    const confirmacao = page.getByRole('dialog', {
      name: 'Encerrar a substituição antes do prazo',
    });
    await expect(confirmacao).toHaveAccessibleDescription(
      'Encerrar agora a substituição de Marlene Teste por Diogo Teste? Marlene Teste volta a ' +
        'atuar na banca na hora. Diogo Teste continua substituído por Isabella Teste até ' +
        '10/02/2027 às 18:00 e não atua. Para que volte a atuar, encerre também essa substituição.',
    );
    await confirmacao.getByRole('button', { name: 'Encerrar substituição' }).click();
    await expect(page.getByRole('button', { name: /a substituição de Marlene Teste/ })).toHaveCount(
      0,
    );
    await expect(page.getByRole('button', { name: /a substituição de Diogo Teste/ })).toBeVisible();
  });

  test('banca sem vice informa que ninguém preside e não impede os outros registros', async ({
    page,
  }) => {
    const servidor = servidorDasSubstituicoes([MARLENE, RENATO, ISABELLA]);
    await abrirAComposicao(page, servidor);
    await expect(avisos(page)).toContainText(SEM_VICE);

    await botaoSubstituir(page, MARLENE.nome).click();
    await expect(janela(page)).toContainText('A banca não tem vice com designação confirmada.');
    await substituidaNaJanela(page).selectOption(RENATO.id);
    await substitutaNaJanela(page).selectOption(ISABELLA.id);
    await preencherPeriodoEMotivo(page);
    await enviarASubstituicao(page);

    await expect(tabelaDasSubstituicoes(page)).toContainText(RENATO.nome);
    expect(servidor.pedidos).toHaveLength(1);
  });

  test('banca sem presidência e sem vice avisa e continua aceitando substituições', async ({
    page,
  }) => {
    const servidor = servidorDasSubstituicoes([RENATO, ISABELLA]);
    await abrirAComposicao(page, servidor);
    await expect(avisos(page)).toContainText(SEM_PRESIDENCIA_E_SEM_VICE);
    await expect(avisos(page)).not.toContainText('A banca não tem vice disponível');
    await conferirAcessibilidadeDaTela(page);

    await botaoSubstituir(page, RENATO.nome).click();
    await substitutaNaJanela(page).selectOption(ISABELLA.id);
    await preencherPeriodoEMotivo(page);
    await enviarASubstituicao(page);

    await expect(tabelaDasSubstituicoes(page)).toContainText(RENATO.nome);
    expect(servidor.pedidos).toHaveLength(1);
  });

  test('o botão indisponível é alcançado pelo teclado, diz o motivo e não abre a janela', async ({
    page,
  }) => {
    await abrirAComposicao(page, servidorDasSubstituicoes([{ ...MARLENE, emMontagem: true }]));

    await composicaoNaTela(page).getByRole('button', { name: 'Confirmar composição' }).focus();
    await page.keyboard.press('Tab');

    await expect(botaoGeral(page)).toBeFocused();
    await expect(botaoGeral(page)).toHaveAccessibleDescription(
      'Confirme a composição da banca antes de registrar uma substituição.',
    );
    await page.keyboard.press('Enter');
    await expect(janela(page)).toBeHidden();
  });

  test('com zoom de 200% o aviso e o botão do vice continuam à vista e sem rolagem lateral', async ({
    page,
  }) => {
    await abrirAComposicao(page, servidorDasSubstituicoes(TODOS, [substituicao(MARLENE, DIOGO)]));

    await ampliarPara200PorCento(page);

    await botaoDoVice(page).scrollIntoViewIfNeeded();
    await expect(botaoDoVice(page)).toBeInViewport();
    await expect(avisos(page)).toContainText(AVISO_DO_VICE);
    await conferirAcessibilidadeDaTela(page);
  });
});
