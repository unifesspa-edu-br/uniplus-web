import { expect, test, type Page } from '@playwright/test';
import {
  MENSAGEM_DO_PRAZO,
  PRAZO_EM_BELEM,
  URL_DA_LISTA,
  cadastroComReenvio,
  cadastroDisponivel,
  cadastroSimulado,
} from '../fixtures/pre-analise-da-banca';
import { ServidorDaPreAnalise } from '../support/api-da-pre-analise';
import {
  abrirCadastro,
  abrirLista,
  abrirPelaLista,
  botaoDeConcluir,
  botaoDeGravarPedido,
  botaoDeReenvio,
  campoDoMotivo,
  concluir,
  confirmacaoDaConclusao,
  dialogoDoReenvio,
  item,
  marcar,
  marcarTudo,
  pedirReenvio,
  voltarALista,
} from '../support/tela-da-pre-analise';

const ILEGIVEL = 'O arquivo está ilegível.';

function mensagensDoNavegador(page: Page): string[] {
  const mensagens: string[] = [];
  page.on('console', (mensagem) => mensagens.push(mensagem.text()));
  return mensagens;
}

test.describe('Pré-análise: pedido de reenvio', () => {
  test('grava o pedido do contracheque e mostra que ainda não foi entregue', async ({ page }) => {
    const mensagens = mensagensDoNavegador(page);
    const servidor = await abrirCadastro(page);

    await pedirReenvio(page, 'Contracheque', ILEGIVEL);

    const documento = page.getByRole('article').filter({ hasText: 'Contracheque' });
    await expect(documento).toContainText(ILEGIVEL);
    await expect(documento).toContainText('A pessoa candidata recebe quando você concluir');
    await expect(documento).toContainText(
      new RegExp(`Pode ser reenviado até ${PRAZO_EM_BELEM.source}`),
    );
    const [envio] = servidor.pedidos('PATCH', '/rascunho-da-conferencia');
    expect(envio.corpo).toEqual({
      pedidos: [{ exigenciaId: 'x1', motivoId: 'm1', explicacao: ILEGIVEL }],
    });
    expect(envio.cabecalhos['if-match']).toBe('"1"');
    expect(mensagens.filter((texto) => texto.includes(ILEGIVEL))).toEqual([]);
  });

  test('pede um documento e um dado, e a conclusão entrega os dois', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await pedirReenvio(page, 'Contracheque', ILEGIVEL);
    await pedirReenvio(page, 'Renda mensal, Integrante 1', 'Informe a renda do mês.');
    await marcarTudo(page);

    await concluir(page);

    const entregues = page.getByRole('list', {
      name: 'Pedidos de reenvio: Renda mensal, Integrante 1',
    });
    await expect(entregues).toContainText('Informe a renda do mês.');
    await expect(entregues).toContainText('Ainda sem reenvio');
    expect(servidor.pedidos('POST', '/conclusoes')[0].corpo).toMatchObject({
      pedidos: [
        { exigenciaId: 'x1', explicacao: ILEGIVEL },
        { dadoCodigo: 'RENDA_MEMBRO', ocorrenciaId: 'membro-2' },
      ],
    });
  });

  test('retira o pedido gravado depois de confirmar', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await pedirReenvio(page, 'Contracheque', ILEGIVEL);

    await page.getByRole('button', { name: 'Retirar pedido de reenvio: Contracheque' }).click();
    await page.getByRole('button', { name: 'Retirar pedido', exact: true }).click();

    await expect(botaoDeReenvio(page)).toBeVisible();
    expect(servidor.pedidos('PATCH', '/rascunho-da-conferencia').at(-1)?.corpo).toMatchObject({
      pedidosRetirados: [{ exigenciaId: 'x1' }],
    });
  });

  test('sem motivo, aponta o campo e não grava', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await botaoDeReenvio(page).click();

    await botaoDeGravarPedido(page).click();

    await expect(campoDoMotivo(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(campoDoMotivo(page)).toHaveAccessibleDescription(/Escolha o motivo/);
    expect(servidor.pedidos('PATCH', '/rascunho-da-conferencia')).toEqual([]);
  });
});

test.describe('Pré-análise: parecer preliminar', () => {
  test('grava só pelo botão, e a conclusão o entrega', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await page.getByRole('button', { name: 'Escrever parecer preliminar' }).click();
    await page
      .getByRole('combobox', { name: /Motivo do parecer preliminar/ })
      .selectOption({ label: 'Documento ilegível' });
    await page.getByRole('textbox', { name: /Texto do parecer preliminar/ }).fill(ILEGIVEL);
    expect(servidor.pedidos('PATCH', '/rascunho-da-conferencia')).toEqual([]);

    await page.getByRole('button', { name: 'Gravar parecer preliminar' }).click();
    await expect(page.getByText('Parecer preliminar gravado.')).toBeVisible();
    await marcarTudo(page);
    await concluir(page);

    await expect(page.getByRole('heading', { name: 'Parecer preliminar entregue' })).toBeVisible();
    expect(servidor.pedidos('POST', '/conclusoes')[0].corpo).toMatchObject({
      parecerPreliminar: { motivoId: 'm1', texto: ILEGIVEL },
    });
  });
});

test.describe('Pré-análise: conclusão, limite e reabertura', () => {
  test('concluir libera um lugar no limite e permite assumir outro cadastro', async ({ page }) => {
    const cadastros = [cadastroSimulado(), cadastroDisponivel()];
    const servidor = await abrirLista(page, { cadastros, limite: 1 });
    const assumir = page.getByRole('button', {
      name: /^Assumir o cadastro da inscrição 2027000002,/,
    });
    await expect(page.getByText('Você tem 1 cadastro em pré-análise.')).toBeVisible();
    await expect(assumir).toHaveAttribute('aria-disabled', 'true');
    await expect(assumir).toHaveAccessibleDescription(/no máximo 1 cadastro em pré-análise/);

    await abrirPelaLista(page);
    await marcarTudo(page);
    await concluir(page);

    await expect(
      page.locator('ui-alert').getByText('deixou de contar no seu limite'),
    ).toBeVisible();
    await voltarALista(page);
    await expect(page.getByText('Você tem 0 cadastros em pré-análise.')).toBeVisible();
    await assumir.click();
    await expect(
      page.getByText(/^Cadastro assumido: .+, chamada 1\. Ele está com você\./).first(),
    ).toBeVisible();
    expect(servidor.pedidos('POST', '/assuncao')).toHaveLength(1);
  });

  const CONCLUSOES = [
    {
      caso: 'com pedido de reenvio',
      pedidos: 1,
      preparar: (page: Page) => pedirReenvio(page, 'Contracheque', ILEGIVEL),
    },
    { caso: 'sem pedido de reenvio', pedidos: 0, preparar: async () => undefined },
  ];
  for (const { caso, pedidos, preparar } of CONCLUSOES) {
    test(`a conclusão ${caso} envia todas as marcações`, async ({ page }) => {
      const servidor = await abrirCadastro(page);
      await preparar(page);
      await marcarTudo(page);

      await concluir(page);

      await expect(page.getByText('Pré-análise concluída', { exact: true })).toBeVisible();
      const [envio] = servidor.pedidos('POST', '/conclusoes');
      expect(envio.corpo).toMatchObject({
        marcacoes: ['c1', 'c2', 'c3'].map((chave) => ({ chave, resposta: 'ATENDIDO' })),
      });
      expect(envio.cabecalhos['idempotency-key']).toBeTruthy();
      expect((envio.corpo as { pedidos: unknown[] }).pedidos).toHaveLength(pedidos);
    });
  }

  test('não conclui com item sem marcação e diz quais faltam', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await marcar(page, 'O documento está legível', 'Atendido');

    await botaoDeConcluir(page).click();

    await expect(page.getByText('Marque todos os itens antes de concluir')).toBeVisible();
    await expect(
      item(page, 'A renda declarada confere').getByText('Marque este item antes de concluir.'),
    ).toBeVisible();
    expect(servidor.pedidos('POST', '/conclusoes')).toEqual([]);
  });

  test('depois do reenvio o mesmo avaliador reabre, vê o arquivo novo e não assume de novo', async ({
    page,
  }) => {
    const cadastros = [cadastroComReenvio()];
    const servidor = await abrirCadastro(page, new ServidorDaPreAnalise({ cadastros }));
    await expect(page.getByText('Há reenvio para rever')).toBeVisible();
    await expect(page.getByText('Arquivo reenviado')).toBeVisible();

    await page.getByRole('button', { name: 'Reabrir pré-análise' }).click();

    await expect(
      page.locator('ui-alert').getByText('O cadastro não conta de novo no seu limite.'),
    ).toBeVisible();
    await expect(page.getByText('Em pré-análise', { exact: true })).toBeVisible();
    expect(servidor.pedidos('POST', '/reaberturas')[0].corpo).toEqual({});
    expect(servidor.pedidos('POST', '/assuncao')).toEqual([]);
  });

  for (const [botao, forma] of [
    ['Abrir', 'PARA_VER'],
    ['Baixar', 'PARA_BAIXAR'],
  ]) {
    test(`${botao} o documento leva a outra aba`, async ({ page }) => {
      await page
        .context()
        .route('https://arquivos.exemplo.invalid/**', (route) =>
          route.fulfill({ contentType: 'text/html', body: '<p>Documento de teste</p>' }),
        );
      const servidor = await abrirCadastro(page);
      const aba = page.waitForEvent('popup');

      await page
        .getByRole('button', { name: `${botao} Arquivo 1 de Contracheque (abre em nova aba)` })
        .click();

      await expect(await aba).toHaveURL(new RegExp(`forma=${forma}$`));
      expect(servidor.pedidos('GET', '/arquivos/arquivo-antigo/acesso')[0].busca).toBe(
        `?forma=${forma}`,
      );
    });
  }
});

test.describe('Pré-análise: prazo encerrado, disputa e limites do que a tela oferece', () => {
  test('prazo encerrado: não oferece reabrir nem pedir reenvio', async ({ page }) => {
    const servidor = new ServidorDaPreAnalise({ cadastros: [cadastroComReenvio()] });
    servidor.prazoEncerrado = true;

    await abrirCadastro(page, servidor);

    await expect(page.getByRole('button', { name: 'Reabrir pré-análise' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Pedir reenvio/ })).toHaveCount(0);
  });

  test('o prazo que vence durante o uso mostra a recusa da API', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await botaoDeReenvio(page).click();
    await campoDoMotivo(page).selectOption({ label: 'Documento ilegível' });
    servidor.prazoEncerrado = true;

    await botaoDeGravarPedido(page).click();

    await expect(dialogoDoReenvio(page).getByText(MENSAGEM_DO_PRAZO)).toBeVisible();
    await dialogoDoReenvio(page).getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('button', { name: /^Pedir reenvio/ })).toHaveCount(0);
  });

  test('o pedido que vence antes da conclusão é avisado antes e depois', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await pedirReenvio(page, 'Contracheque', ILEGIVEL);
    await marcarTudo(page);
    servidor.prazoEncerrado = true;

    await botaoDeConcluir(page).click();
    await expect(
      confirmacaoDaConclusao(page).getByRole('list', { name: 'Pedidos que não serão entregues' }),
    ).toContainText('Contracheque');
    await confirmacaoDaConclusao(page).getByRole('button', { name: 'Concluir' }).click();

    const aviso = page
      .locator('ui-alert')
      .filter({ hasText: 'Pedidos de reenvio que não foram entregues' });
    await expect(aviso).toContainText('Contracheque');
  });

  test('quem perde a disputa vê a explicação e a lista atualizada', async ({ page }) => {
    const servidor = await abrirLista(page, { cadastros: [cadastroDisponivel()] });
    servidor.assumidoPorOutraPessoa = true;

    await page
      .getByRole('button', { name: /^Assumir o cadastro da inscrição 2027000002,/ })
      .click();

    await expect(page.getByText('Este cadastro já está com uma pessoa avaliadora.')).toBeVisible();
    await expect(page.getByText('A lista foi atualizada.')).toBeVisible();
    await expect(page.getByText('Sem ação')).toBeVisible();
  });

  test('não oferece deferir, indeferir, parecer definitivo, voto nem publicação', async ({
    page,
  }) => {
    await abrirCadastro(page);

    await expect(botaoDeConcluir(page)).toBeVisible();
    await expect(
      page.getByRole('button', {
        name: /deferir|aprovar|parecer(?! preliminar)|votar|voto|publicar/i,
      }),
    ).toHaveCount(0);
  });

  test('sem lista de conferência, avisa, essa parte não aparece e conclui sem marcações', async ({
    page,
  }) => {
    const servidor = await abrirCadastro(page, new ServidorDaPreAnalise({ itens: [] }));

    await expect(
      page.getByText('Análise sem lista de conferência.', { exact: true }),
    ).toBeVisible();
    await expect(botaoDeConcluir(page)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lista de conferência' })).toHaveCount(0);

    await concluir(page);

    await expect(
      page.locator('ui-alert').getByText('deixou de contar no seu limite'),
    ).toBeVisible();
    const [conclusao] = servidor.pedidos('POST', '/conclusoes');
    expect(conclusao.corpo).toMatchObject({ marcacoes: [] });
  });

  test('quem não está designado na banca não abre a tela', async ({ page }) => {
    const servidor = new ServidorDaPreAnalise({ semDesignacao: true });
    await servidor.instalar(page);

    await page.goto(URL_DA_LISTA);

    await expect(page).toHaveURL(/acesso-negado/);
    expect(servidor.recebidos.filter((p) => p.caminho.includes('/avaliacoes'))).toEqual([]);
  });
});

test.describe('Pré-análise: marcações gravadas aos poucos', () => {
  test('marca parte da lista, sai, volta e encontra o que marcou', async ({ page }) => {
    const servidor = await abrirLista(page);
    await abrirPelaLista(page);
    await marcar(page, 'A renda declarada confere', 'Não atendido');
    await expect(item(page, 'A renda declarada confere')).toContainText('Gravada.');

    await voltarALista(page);
    await abrirPelaLista(page);

    await expect(
      item(page, 'A renda declarada confere').getByRole('radio', { name: 'Não atendido' }),
    ).toBeChecked();
    await expect(page.getByText('Falta responder 2 de 3 itens.')).toBeVisible();
    expect(servidor.pedidos('PATCH', '/rascunho-da-conferencia').map((p) => p.corpo)).toEqual([
      { marcacoes: [{ chave: 'c2', resposta: 'NAO_ATENDIDO' }] },
    ]);
  });

  test('a falha ao gravar mantém a escolha e permite gravar de novo', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    servidor.gravacoesComFalha = 1;
    const legivel = item(page, 'O documento está legível');

    await marcar(page, 'O documento está legível', 'Atendido');
    await expect(
      page.getByText('Há marcações que não foram gravadas. Veja o motivo em cada item.'),
    ).toBeVisible();
    await expect(legivel.getByRole('radio', { name: 'Atendido', exact: true })).toBeChecked();
    await page.getByRole('button', { name: 'Gravar o que falta' }).click();

    await expect(legivel).toContainText('Gravada.');
    await expect(page.getByText('O que faltava foi gravado.')).toBeVisible();
    expect(servidor.pedidos('PATCH', '/rascunho-da-conferencia')).toHaveLength(2);
  });
});
