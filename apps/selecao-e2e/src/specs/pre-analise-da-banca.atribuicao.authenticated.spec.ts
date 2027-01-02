import { expect, test } from '@playwright/test';
import { FERNANDA } from '../fixtures/atribuicao-na-banca';
import { cadastroDaBanca } from '../fixtures/lista-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  abrirAtribuicaoNaPreAnalise,
  abrirDialogo,
  botaoDeAtribuir,
  botaoDeConfirmar,
  caixaDaLinha,
  campoDaJustificativa,
  campoDaPessoa,
  dialogo,
} from '../support/tela-da-atribuicao-na-banca';
import {
  celula,
  codigosDaRecusa,
  mensagensDaRecusa,
  teclarEm,
} from '../support/tela-da-lista-da-banca';

const MOTIVO = 'Divisão do trabalho da semana.';
const COM_A_FERNANDA = `Em pré-análise, com ${FERNANDA.nome}`;

test.describe('Pré-análise: quem conduz passa cadastros a outra pessoa', () => {
  test('atribui um livre e redistribui outro só pelo teclado', async ({ page }) => {
    const mensagens: string[] = [];
    page.on('console', (mensagem) => mensagens.push(mensagem.text()));
    const servidor = await abrirAtribuicaoNaPreAnalise(page);
    await expect(
      page.getByRole('link', { name: /^Abrir o cadastro da inscrição 2027000002,/ }),
    ).toBeVisible();

    await teclarEm(page, caixaDaLinha(page, 1), 'Space');
    await teclarEm(page, caixaDaLinha(page, 2), 'Space');
    await teclarEm(page, botaoDeAtribuir(page));
    await tabularAte(page, campoDaPessoa(page));
    await page.keyboard.type('Fernanda');
    await expect(campoDaPessoa(page).locator('option:checked')).toHaveText(
      `${FERNANDA.nome} — 2 cadastros em pré-análise`,
    );
    await expect(page.locator('sel-analise-documental-page')).not.toContainText(/em análise/i);
    await tabularAte(page, campoDaJustificativa(page));
    await page.keyboard.type(MOTIVO);
    await teclarEm(page, botaoDeConfirmar(page));

    await expect(dialogo(page)).toBeHidden();
    await expect(page.locator('div[tabindex="-1"]:focus')).toContainText('2 cadastros atribuídos');
    await expect(celula(page, 1, 3)).toHaveText(COM_A_FERNANDA);
    await expect(celula(page, 2, 3)).toHaveText(COM_A_FERNANDA);
    const [envio] = servidor.pedidos('POST', '/atribuicoes');
    expect(envio.corpo).toEqual({
      avaliacaoIds: [cadastroDaBanca(1).avaliacaoId, cadastroDaBanca(2).avaliacaoId],
      designacaoId: FERNANDA.designacaoId,
      justificativa: MOTIVO,
    });
    const comDadoDePessoa = /Fernanda|Pessoa Candidata|Divisão do trabalho/;
    expect(mensagens.filter((texto) => comDadoDePessoa.test(texto))).toEqual([]);
  });

  test('cada cadastro recusado aparece com o motivo recebido', async ({ page }) => {
    const servidor = await abrirAtribuicaoNaPreAnalise(page);
    const causas = [
      {
        code: 'uniplus.selecao.pre_analise.prazo_encerrado',
        message: 'O prazo do formulário terminou.',
        field: 'avaliacaoIds[0]',
      },
      {
        code: 'uniplus.selecao.avaliacao.sem_envio',
        message: 'Não há documentos enviados neste cadastro.',
        field: 'avaliacaoIds[0]',
      },
      {
        code: 'uniplus.selecao.pre_analise.ja_concluida',
        message: 'A pré-análise deste cadastro já foi concluída.',
        field: 'avaliacaoIds[1]',
      },
      {
        code: 'uniplus.selecao.avaliacao.limite_atingido',
        message: 'Esta atribuição passa do limite de cadastros por pessoa.',
      },
    ];
    servidor.recusaDoEnvio = problema(422, causas[0].code, causas[0].message, causas);
    await abrirDialogo(page, 1, 2);
    await campoDaPessoa(page).selectOption(FERNANDA.designacaoId);
    await campoDaJustificativa(page).fill(MOTIVO);

    await botaoDeConfirmar(page).click();

    const primeiro = 'Inscrição 2027000001, Pessoa Candidata 1: Ampla concorrência, chamada 1.';
    const segundo = 'Inscrição 2027000002, Pessoa Candidata 2: Escola pública, chamada 1.';
    await expect(mensagensDaRecusa(dialogo(page))).toHaveText([
      `${primeiro} ${causas[0].message}`,
      `${primeiro} ${causas[1].message}`,
      `${segundo} ${causas[2].message}`,
      causas[3].message,
    ]);
    await expect(codigosDaRecusa(dialogo(page))).toHaveText(causas.map((causa) => causa.code));
  });

  test('integrante que não conduz não vê a marcação, a barra nem o cadastro alheio', async ({
    page,
  }) => {
    await abrirAtribuicaoNaPreAnalise(page, { podeConduzir: false });

    // Só o resumo diz se a pessoa conduz: a conferência vale depois que ele chegou.
    await expect(page.getByText('Você tem 0 cadastros em pré-análise.')).toBeVisible();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(botaoDeAtribuir(page)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Abrir o cadastro/ })).toHaveCount(0);
  });
});
