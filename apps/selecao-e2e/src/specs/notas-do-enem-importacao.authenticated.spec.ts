import { expect, test } from '@playwright/test';
import {
  ERICK,
  HELENA,
  retornoComLinhaSemInscrito,
  retornoDe23Campos,
  retornoSemUmInscrito,
} from '../fixtures/arquivo-do-inep-sintetico';
import {
  ID_DO_ENVIO,
  envioDeDuasPartes,
  importacaoDaParte,
} from '../fixtures/envio-em-partes-do-enem';
import { LEIAUTES, json, problema, simularApi } from '../fixtures/notas-do-enem';
import {
  INSCRITAS,
  abrir,
  cartaoDeImportacao,
  escolherArquivo,
  escolherEdicao,
  escolherLeiauteDeRetorno,
  escolherParteDeRetorno,
  semNenhumCpfNaTela,
} from '../support/passos-da-tela-de-notas-do-enem';

/** Importação do arquivo de retorno do INEP na tela de notas do ENEM, com a API simulada. */

test.describe('Notas do ENEM do processo', () => {
  test('com a edição e sem leiaute ou arquivo, a importação aponta cada falta e nada sai', async ({
    page,
  }) => {
    const registro = await simularApi(page);
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');

    await cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' }).click();
    await expect(page.getByText('Escolha o leiaute do arquivo de retorno.')).toBeVisible();
    await expect(page.getByText('Escolha o arquivo de retorno do INEP.')).toBeVisible();
    await expect(page.getByLabel('Leiaute do arquivo de retorno')).toBeFocused();

    expect(registro.importacoes).toEqual([]);
  });

  test('com um só leiaute de retorno não há campo a escolher e só falta o arquivo', async ({
    page,
  }) => {
    const registro = await simularApi(page, { leiautes: { retorno: [LEIAUTES.retorno[0]] } });
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');

    await expect(page.getByLabel('Leiaute do arquivo de retorno')).toHaveCount(0);
    await cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' }).click();
    await expect(page.getByText('Escolha o arquivo de retorno do INEP.')).toBeVisible();
    await expect(page.getByText('Escolha o leiaute do arquivo de retorno.')).toHaveCount(0);

    expect(registro.importacoes).toEqual([]);
  });

  test('importa o arquivo e informa os CPFs atualizados sem dados pessoais', async ({ page }) => {
    const retorno = retornoComLinhaSemInscrito(INSCRITAS, ERICK);
    const registro = await simularApi(page);
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');
    await escolherLeiauteDeRetorno(page);
    await escolherArquivo(page, 'retorno-inep-2025.txt', retorno);
    const cartao = cartaoDeImportacao(page);
    await cartao.getByRole('button', { name: 'Importar notas' }).click();
    await expect(cartao.getByRole('heading', { name: 'Resultado da importação' })).toBeFocused();
    await expect(cartao.getByText('3 CPFs atualizados.')).toBeVisible();
    await expect(
      cartao.getByText('As pessoas que não estão no arquivo mantêm a nota que já tinham.'),
    ).toBeVisible();
    await expect(cartao.getByRole('tab')).toHaveCount(0);
    for (const pessoa of [...INSCRITAS, ERICK])
      await expect(cartao.getByText(pessoa.nome)).toHaveCount(0);
    expect(registro.importacoes).toHaveLength(1);
    expect(registro.importacoes[0].includes(retorno)).toBe(true);
    await expect(page.locator('.uni-uploader__item')).toHaveCount(0);
    await semNenhumCpfNaTela(page);
  });

  test('sem envio gerado na edição, a importação manda gerar o envio antes e nada sai', async ({
    page,
  }) => {
    const registro = await simularApi(page, { envios: [] });
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');

    const importar = cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' });
    await expect(importar).toBeDisabled();
    await expect(importar).toHaveAccessibleDescription(
      'Gere o envio ao INEP desta edição antes de importar o retorno.',
    );

    expect(registro.importacoes).toEqual([]);
  });

  test('com um envio de duas partes, a importação exige a parte e envia o envio e a parte escolhida', async ({
    page,
  }) => {
    const registro = await simularApi(page, {
      envios: [envioDeDuasPartes()],
      importar: json(importacaoDaParte(2), 201),
    });
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');
    await escolherLeiauteDeRetorno(page);
    await escolherArquivo(page, 'retorno-inep-2025.txt', retornoSemUmInscrito(INSCRITAS, HELENA));
    const importar = cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' });

    await importar.click();
    await expect(
      page.getByText('Escolha a parte do envio a que o arquivo responde.'),
    ).toBeVisible();
    await expect(cartaoDeImportacao(page).getByLabel('Parte do envio')).toBeFocused();
    expect(registro.importacoes).toEqual([]);

    await escolherParteDeRetorno(page, 2);
    await importar.click();

    await expect(cartaoDeImportacao(page).getByText('3 CPFs atualizados.')).toBeVisible();
    const corpo = registro.importacoes[0].toString('latin1');
    expect(corpo).toContain(`name="envioId"\r\n\r\n${ID_DO_ENVIO}\r\n`);
    expect(corpo).toContain('name="numeroDaParte"\r\n\r\n2\r\n');
  });

  test('arquivo já importado antes diz que nada mudou', async ({ page }) => {
    await simularApi(page, {
      importar: json(importacaoDaParte(1, { registrado: false }), 200),
    });
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');
    await escolherLeiauteDeRetorno(page);
    await escolherArquivo(page, 'retorno-inep-2025.txt', retornoSemUmInscrito(INSCRITAS, HELENA));
    await cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' }).click();
    await expect(
      page.getByText('O retorno desta parte já tinha sido recebido. Nada mudou.'),
    ).toBeVisible();
  });

  test('arquivo fora do leiaute: nenhuma nota gravada e posição da recusa', async ({ page }) => {
    await simularApi(page, {
      importar: {
        ...problema(
          422,
          'arquivo_fora_do_leiaute',
          'O arquivo não confere com o leiaute escolhido',
        ),
        body: JSON.stringify({
          type: 'about:blank',
          status: 422,
          title: 'O arquivo não confere com o leiaute escolhido',
          code: 'uniplus.selecao.notas_do_enem.arquivo_fora_do_leiaute',
          errors: [
            {
              field: 'arquivo',
              code: 'uniplus.selecao.notas_do_enem.arquivo_fora_do_leiaute',
              message: 'Linha 1: o arquivo tem 23 campos e o leiaute escolhido espera 20.',
              posicaoNoArquivo: { linha: 1 },
            },
          ],
        }),
      },
    });
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');
    await escolherLeiauteDeRetorno(page);
    await escolherArquivo(page, 'retorno-inep-2025.txt', retornoDe23Campos(INSCRITAS));

    await cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' }).click();

    const alerta = page.getByRole('alert').filter({ hasText: 'Arquivo recusado' });
    await expect(alerta).toBeFocused();
    await expect(alerta).toContainText('nenhuma nota foi gravada');
    await expect(alerta).toContainText('O arquivo não confere com o leiaute escolhido');
    await expect(alerta).toContainText(
      'Linha 1: o arquivo tem 23 campos e o leiaute escolhido espera 20.',
    );
    await expect(alerta).toContainText('Linha 1.');
    await expect(page.locator('.uni-uploader__item')).toHaveCount(1);
  });

  test('com um só leiaute a recusa por leiaute não manda conferir uma escolha que não existe', async ({
    page,
  }) => {
    await simularApi(page, {
      leiautes: { retorno: [LEIAUTES.retorno[0]] },
      importar: problema(
        422,
        'arquivo_fora_do_leiaute',
        'Arquivo fora do leiaute',
        'Linha 1, coluna 21.',
      ),
    });
    await abrir(page);
    await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');
    await escolherArquivo(page, 'retorno-inep-2025.txt', retornoDe23Campos(INSCRITAS));

    await cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' }).click();

    const alerta = page.getByRole('alert').filter({ hasText: 'Arquivo recusado' });
    await expect(alerta).toContainText('nenhuma nota foi gravada');
    await expect(alerta).toContainText('Envie o arquivo exatamente como o INEP o devolveu');
    await expect(alerta).not.toContainText('Confira se o leiaute selecionado');
  });

  for (const [status, codigo, trecho] of [
    [413, 'arquivo_grande_demais', 'O arquivo passa do tamanho aceito'],
    [415, 'tipo_de_arquivo_nao_aceito', 'O tipo do arquivo não é aceito'],
  ] as const) {
    test(`a recusa ${status} da API chega com a explicação`, async ({ page }) => {
      await simularApi(page, { importar: problema(status, codigo, trecho) });
      await abrir(page);
      await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');
      await escolherLeiauteDeRetorno(page);
      await escolherArquivo(page, 'retorno-inep-2025.txt', retornoSemUmInscrito(INSCRITAS, HELENA));

      await cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' }).click();

      const alerta = page.getByRole('alert').filter({ hasText: 'Arquivo recusado' });
      await expect(alerta).toContainText('nenhuma nota foi gravada');
      await expect(alerta).toContainText(trecho);
    });
  }
});
