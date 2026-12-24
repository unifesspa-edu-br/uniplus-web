import { expect, test } from '@playwright/test';
import { FERNANDA, OPCAO_DA_FERNANDA } from '../fixtures/atribuicao-na-banca';
import { cadastroDaBanca } from '../fixtures/lista-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import {
  abrirComoPresidencia,
  abrirDialogo,
  botaoDeAtribuir,
  botaoDeConfirmar,
  caixaDaLinha,
  campoDaJustificativa,
  campoDaPessoa,
  dialogo,
  marcarTodos,
  preencher,
} from '../support/tela-da-atribuicao-na-banca';
import {
  abrirListaDaBanca,
  aviso,
  celula,
  codigosDaRecusa,
  mensagensDaRecusa,
} from '../support/tela-da-lista-da-banca';

const MOTIVO = 'Divisão do trabalho da semana.';
const ID_1 = cadastroDaBanca(1).avaliacaoId;
const ID_2 = cadastroDaBanca(2).avaliacaoId;
const FALTA_A_PESSOA = 'Escolha a pessoa que vai analisar.';
const FALTA_A_JUSTIFICATIVA = 'Escreva a justificativa.';
const LONGA_DEMAIS = 'A justificativa pode ter no máximo 500 caracteres.';

test.describe('Atribuição de cadastros: marcar e enviar', () => {
  test('atribui um disponível e redistribui outro, e mostra com quem ficaram', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);
    await abrirDialogo(page, 1, 2);
    await expect(dialogo(page).getByRole('listitem')).toHaveText([
      'Inscrição 2027000001, Pessoa Candidata 1: Ampla concorrência, chamada 1',
      'Inscrição 2027000002, Pessoa Candidata 2: Escola pública, chamada 1',
    ]);

    await preencher(page, `  ${MOTIVO}  `);
    await botaoDeConfirmar(page).click();

    await expect(dialogo(page)).toBeHidden();
    await expect(aviso(page, 'cadastros atribuídos')).toContainText(
      '2 cadastros atribuídos a Fernanda Laura Nicole Drumond.',
    );
    await expect(celula(page, 1, 3)).toHaveText(`Em análise, com ${FERNANDA.nome}`);
    await expect(celula(page, 2, 3)).toHaveText(`Em análise, com ${FERNANDA.nome}`);
    const [envio] = servidor.pedidos('POST', '/atribuicoes');
    expect(envio.corpo).toEqual({
      avaliacaoIds: [ID_1, ID_2],
      designacaoId: FERNANDA.designacaoId,
      justificativa: MOTIVO,
    });
    expect(envio.cabecalhos['idempotency-key']).toBeTruthy();
  });

  test('«Marcar todos» deixa de fora o concluído, que diz que não se redistribui', async ({
    page,
  }) => {
    await abrirComoPresidencia(page);

    await marcarTodos(page).press('Space');

    await expect(page.getByText('2 cadastros marcados.')).toBeVisible();
    await expect(caixaDaLinha(page, 3)).toHaveCount(0);
    await expect(celula(page, 3, 0)).toContainText('Concluído: não se redistribui.');
  });

  test('sem cadastro marcado, explica no botão e não abre o diálogo', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);

    await expect(botaoDeAtribuir(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(botaoDeAtribuir(page)).toHaveAccessibleDescription(/Nenhum cadastro marcado/);
    await botaoDeAtribuir(page).press('Enter');

    await expect(dialogo(page)).toBeHidden();
    expect(servidor.pedidos('GET', '/designacoes-em-exercicio')).toEqual([]);
  });

  test('a escolha mostra quantos cadastros cada pessoa já tem', async ({ page }) => {
    await abrirComoPresidencia(page);
    await abrirDialogo(page, 1);

    await expect(campoDaPessoa(page).getByRole('option')).toHaveText([
      'Escolha a pessoa',
      OPCAO_DA_FERNANDA,
      'Pessoa sem nome informado — nenhum cadastro em análise',
    ]);
  });

  test('quem não conduz a banca não marca nem atribui', async ({ page }) => {
    await abrirListaDaBanca(page);

    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(botaoDeAtribuir(page)).toHaveCount(0);
  });
});

test.describe('Atribuição de cadastros: preenchimento', () => {
  for (const [caso, texto] of [
    ['vazia', ''],
    ['só com espaços', '   '],
  ]) {
    test(`sem pessoa e com justificativa ${caso}, aponta os dois campos`, async ({ page }) => {
      const servidor = await abrirComoPresidencia(page);
      await abrirDialogo(page, 1);
      await campoDaJustificativa(page).fill(texto);

      await botaoDeConfirmar(page).click();

      await expect(campoDaPessoa(page)).toHaveAccessibleDescription(FALTA_A_PESSOA);
      await expect(campoDaJustificativa(page)).toHaveAccessibleDescription(
        new RegExp(FALTA_A_JUSTIFICATIVA),
      );
      expect(servidor.pedidos('POST', '/atribuicoes')).toEqual([]);
    });
  }

  test('justificativa com 500 caracteres é aceita', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);
    await abrirDialogo(page, 1);
    await preencher(page, 'a'.repeat(500));

    await botaoDeConfirmar(page).click();

    await expect(dialogo(page)).toBeHidden();
    expect(servidor.pedidos('POST', '/atribuicoes')).toHaveLength(1);
  });

  test('justificativa com 501 caracteres é recusada no campo', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);
    await abrirDialogo(page, 1);
    await preencher(page, 'a'.repeat(501));

    await botaoDeConfirmar(page).click();

    await expect(campoDaJustificativa(page)).toHaveAccessibleDescription(new RegExp(LONGA_DEMAIS));
    expect(servidor.pedidos('POST', '/atribuicoes')).toEqual([]);
  });
});

test.describe('Atribuição de cadastros: recusas e falhas', () => {
  test('mostra todas as recusas na ordem, com o cadastro de cada uma', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);
    const causas = [
      {
        code: 'uniplus.selecao.avaliacao.atribuicao_mudou',
        message: 'Atualize a lista.',
        field: 'avaliacaoIds[1]',
      },
      {
        code: 'uniplus.selecao.avaliacao.destino_indisponivel',
        message: 'A pessoa escolhida não está em exercício.',
        field: 'designacaoId',
      },
    ];
    servidor.recusaDoEnvio = problema(422, causas[0].code, causas[0].message, causas);
    await abrirDialogo(page, 1, 2);
    await preencher(page, MOTIVO);

    await botaoDeConfirmar(page).click();

    await expect(mensagensDaRecusa(dialogo(page))).toHaveText([
      'Inscrição 2027000002, Pessoa Candidata 2: Escola pública, chamada 1. A atribuição deste cadastro mudou durante a operação.',
      causas[1].message,
    ]);
    await expect(codigosDaRecusa(dialogo(page))).toHaveText(causas.map((causa) => causa.code));
    await expect(campoDaPessoa(page)).toHaveAccessibleDescription(causas[1].message);
    await expect(dialogo(page)).toContainText('A lista de cadastros foi atualizada.');
    await expect(campoDaJustificativa(page)).toHaveValue(MOTIVO);
  });

  test('sem resposta, repete o mesmo pedido com a mesma chave', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);
    servidor.envioSemResposta = true;
    await abrirDialogo(page, 1);
    await preencher(page, MOTIVO);
    await botaoDeConfirmar(page).click();
    await expect(dialogo(page)).toContainText('Este é o envio anterior, sem confirmação');
    await dialogo(page).getByRole('button', { name: 'Cancelar' }).click();

    servidor.envioSemResposta = false;
    await page.getByRole('button', { name: 'Repetir a atribuição' }).click();
    await expect(dialogo(page)).toContainText(MOTIVO);
    await dialogo(page).getByRole('button', { name: 'Repetir envio' }).click();

    await expect(aviso(page, '1 cadastro atribuído')).toBeVisible();
    const envios = servidor.pedidos('POST', '/atribuicoes');
    expect(new Set(envios.map((envio) => envio.cabecalhos['idempotency-key'])).size).toBe(1);
    expect(envios.at(-1)?.corpo).toEqual(envios[0].corpo);
    expect(envios.length).toBeGreaterThan(1);
  });

  test('sem ninguém em exercício, avisa e não deixa confirmar', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page, { pessoas: [] });
    await abrirDialogo(page, 1);

    await expect(dialogo(page)).toContainText('Ninguém em exercício nesta banca');
    await expect(botaoDeConfirmar(page)).toHaveAttribute('aria-disabled', 'true');
    await botaoDeConfirmar(page).press('Enter');
    expect(servidor.pedidos('POST', '/atribuicoes')).toEqual([]);
  });

  test('falha ao ler as pessoas permite tentar de novo', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);
    servidor.pessoasIndisponiveis = true;
    await abrirDialogo(page, 1);
    await expect(dialogo(page)).toContainText('Não foi possível carregar as pessoas da banca');

    servidor.pessoasIndisponiveis = false;
    await dialogo(page).getByRole('button', { name: 'Tentar novamente' }).click();

    await expect(campoDaPessoa(page)).toBeVisible();
  });
});
