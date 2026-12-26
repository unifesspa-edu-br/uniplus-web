import { expect, test } from '@playwright/test';
import { URL_DO_CADASTRO, cadastroAberto } from '../fixtures/cadastro-da-banca';
import { URL_DA_LISTA, cadastroDaBanca, semOsCampos } from '../fixtures/lista-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import { ServidorDoCadastro } from '../support/api-do-cadastro-da-banca';
import { abrirPagina, aviso } from '../support/tela-da-lista-da-banca';
import {
  abrirCadastroDaBanca,
  botaoDoArquivo,
  documento,
  simularArmazenamento,
  valorDe,
} from '../support/tela-do-cadastro-da-banca';

const ENVIADO = /Entregue, enviado em 03\/02\/2027\D+11:20/;
const LEITURA_DO_CADASTRO = /\/avaliacoes\/[^/?]+$/;

test.describe('Cadastro da banca: dados e documentos', () => {
  test('mostra os dados declarados e diz por que um valor não aparece', async ({ page }) => {
    await abrirCadastroDaBanca(page);

    await expect(page.getByRole('heading', { name: 'Composição familiar' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Integrante 1' }).first()).toBeVisible();
    await expect(valorDe(page, 'Tipo de moradia')).toHaveText('Casa alugada');
    await expect(valorDe(page, 'Renda mensal')).toHaveText('Um salário mínimo');
    await expect(valorDe(page, 'Observação')).toHaveText('Sem resposta');
    await expect(valorDe(page, 'Condição de saúde')).toHaveText('Sem acesso');
  });

  test('mostra a situação da entrega de cada documento, por pessoa', async ({ page }) => {
    await abrirCadastroDaBanca(page);

    await expect(page.getByRole('article')).toHaveCount(4);
    await expect(documento(page, 'Comprovante de residência')).toContainText(ENVIADO);
    await expect(documento(page, 'Histórico escolar')).toContainText(
      'Situação da entrega: Não apresentado (documento facultativo) (ainda não se sabe se a exigência vale)',
    );
    await expect(documento(page, 'Contracheque')).toContainText('(exigência dispensada)');
    await expect(documento(page, 'Laudo médico')).toContainText('Entregue, sem acesso');
    await expect(documento(page, 'Laudo médico').getByRole('button')).toHaveCount(0);
  });

  test('mostra o CPF completo, com o nome, ao lado do documento de cada pessoa', async ({
    page,
  }) => {
    await abrirCadastroDaBanca(page);

    await expect(documento(page, 'Comprovante de residência')).toContainText(
      'CPF de Pessoa Candidata 1: 529.982.247-25',
    );
    await expect(documento(page, 'Contracheque')).toContainText(
      'CPF de Pessoa da Família 1: 111.444.777-35',
    );
    await expect(valorDe(page, 'Logradouro comprovado')).toHaveText('Não informado');
    await expect(valorDe(page, 'Nome civil')).toHaveText('Pessoa Candidata 1');
    await expect(page.getByRole('button', { name: /CPF/ })).toHaveCount(0);
    await expect(page).not.toHaveURL(/529|111/);
    await expect(page).not.toHaveTitle(/529|111/);
  });

  test('a chamada sem número aparece como não informada', async ({ page }) => {
    await abrirCadastroDaBanca(page, { cadastro: cadastroAberto({ chamada: { id: 'c1' } }) });

    await expect(valorDe(page, 'Chamada')).toHaveText('Não informada');
    await expect(page.getByText('Com quem está')).toHaveCount(0);
  });

  test('quem conduz a banca vê com quem está o cadastro', async ({ page }) => {
    const atribuidaA = { designacaoId: 'd1', nome: 'Kevin Anderson Carvalho' };
    const cadastro = cadastroAberto({ atribuidaAMim: false, atribuidaA });

    await abrirCadastroDaBanca(page, { cadastro, podeConduzir: true });

    await expect(valorDe(page, 'Com quem está')).toHaveText(atribuidaA.nome);
  });

  test('abre o cadastro pela lista e volta a ela', async ({ page }) => {
    const cadastros = [cadastroDaBanca(1, { situacao: 'EM_ANALISE', atribuidaAMim: true })];
    await abrirPagina(page, new ServidorDoCadastro({ cadastros }));

    await page
      .getByRole('link', { name: /^Abrir o cadastro da inscrição 2027000001, Pessoa Candidata 1,/ })
      .click();
    await expect(page).toHaveURL(new RegExp(`${URL_DO_CADASTRO}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cadastro para análise');
    await page.getByRole('link', { name: 'Voltar aos cadastros da banca' }).click();

    await expect(page).toHaveURL(new RegExp(`${URL_DA_LISTA}$`));
    await expect(page.getByRole('table')).toBeVisible();
  });
});

test.describe('Cadastro da banca: campos que a API omite', () => {
  test('sem os campos de documentos e de dados, diz que não estão disponíveis', async ({
    page,
  }) => {
    const omitidos = semOsCampos(cadastroAberto(), 'itens', 'dadosDeclarados');

    await abrirCadastroDaBanca(page, { cadastro: omitidos });

    await expect(
      page.getByText('Os dados declarados ainda não estão disponíveis para consulta.'),
    ).toBeVisible();
    await expect(
      page.getByText('Os documentos deste cadastro ainda não estão disponíveis para consulta.'),
    ).toBeVisible();
  });

  test('listas vazias com envio feito dizem que nada cabe a esta banca', async ({ page }) => {
    const cadastro = cadastroAberto({ itens: [], dadosDeclarados: [] });

    await abrirCadastroDaBanca(page, { cadastro });

    await expect(
      page.getByText('Não há dados declarados para mostrar neste cadastro.'),
    ).toBeVisible();
    await expect(
      page.getByText('Nenhum documento deste cadastro cabe a esta banca.'),
    ).toBeVisible();
  });

  test('sem envio, diz que a pessoa convocada não enviou documentos', async ({ page }) => {
    const semEnvio = semOsCampos(cadastroAberto({ itens: [] }), 'enviadoEm');

    await abrirCadastroDaBanca(page, { cadastro: semEnvio });

    await expect(page.getByText('A pessoa convocada não enviou documentos.')).toBeVisible();
    await expect(page.getByText('Documentos enviados em')).toHaveCount(0);
  });
});

test.describe('Cadastro da banca: arquivos', () => {
  for (const [acao, forma] of [
    ['Abrir', 'PARA_VER'],
    ['Baixar', 'PARA_BAIXAR'],
  ] as const) {
    test(`«${acao}» pede o acesso e leva o arquivo a outra aba`, async ({ page }) => {
      await simularArmazenamento(page);
      const servidor = await abrirCadastroDaBanca(page);
      const aba = page.waitForEvent('popup');

      await botaoDoArquivo(page, acao).click();

      await expect(await aba).toHaveURL(new RegExp(`forma=${forma}$`));
      const [pedido] = servidor.pedidos('GET', '/arquivos/q1/acesso');
      expect(pedido.consulta.get('forma')).toBe(forma);
    });
  }

  test('o formato que o navegador não mostra só pode ser baixado', async ({ page }) => {
    await abrirCadastroDaBanca(page);
    const nome = 'Contracheque, Integrante 1';

    await expect(botaoDoArquivo(page, 'Baixar', nome)).toBeVisible();
    await expect(botaoDoArquivo(page, 'Abrir', nome)).toHaveCount(0);
  });

  test('arquivo não disponível é dito no próprio arquivo, sem retirar o cadastro', async ({
    page,
  }) => {
    const servidor = await abrirCadastroDaBanca(page);
    const codigo = 'uniplus.selecao.documento_da_inscricao.arquivo_nao_encontrado';
    servidor.recusaDoArquivo = problema(404, codigo, 'Arquivo não encontrado.');

    await botaoDoArquivo(page, 'Abrir').click();

    await expect(aviso(page, 'Arquivo não disponível')).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(4);
  });

  test('arquivo negado com o cadastro ainda legível mantém a tela e diz que falta a permissão', async ({
    page,
  }) => {
    const servidor = await abrirCadastroDaBanca(page);
    servidor.recusaDoArquivo = problema(403, 'uniplus.auth.sem_permissao', 'Sem permissão.');
    const releitura = page.waitForResponse(LEITURA_DO_CADASTRO);

    await botaoDoArquivo(page, 'Abrir').click();
    await releitura;

    await expect(documento(page, 'Comprovante de residência')).toContainText(
      'Você não tem permissão para esta ação.',
    );
    await expect(page.getByRole('article')).toHaveCount(4);
    await expect(page.locator('sel-cadastro-retirado')).toHaveCount(0);
  });

  test('arquivo negado seguido de leitura recusada tira os dados da tela', async ({ page }) => {
    const servidor = await abrirCadastroDaBanca(page);
    servidor.recusaDoArquivo = problema(403, 'uniplus.auth.sem_permissao', 'Sem permissão.');
    const codigo = 'uniplus.selecao.avaliacao.nao_encontrada';
    servidor.recusaDaLeitura = problema(404, codigo, 'Cadastro não encontrado.');

    await botaoDoArquivo(page, 'Abrir').click();

    const retirada = page.locator('sel-cadastro-retirado');
    await expect(retirada).toContainText('Este cadastro saiu da tela');
    await expect(retirada).toBeFocused();
    await expect(page.getByRole('article')).toHaveCount(0);
    for (const dado of ['Pessoa Candidata 1', '529.982.247-25', 'Casa alugada']) {
      await expect(page.getByText(dado)).toHaveCount(0);
    }
    await expect(page.getByText('Comprovante de residência')).toHaveCount(0);
  });

  test('falha ao registrar o acesso permite tentar de novo', async ({ page }) => {
    await simularArmazenamento(page);
    const servidor = await abrirCadastroDaBanca(page);
    const codigo = 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar';
    servidor.recusaDoArquivo = problema(500, codigo, 'Falha ao registrar.');
    await botaoDoArquivo(page, 'Abrir').click();
    await expect(aviso(page, 'Não foi possível registrar o seu acesso')).toBeVisible();
    servidor.recusaDoArquivo = null;
    const aba = page.waitForEvent('popup');

    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await expect(await aba).toHaveURL(/forma=PARA_VER$/);
  });
});

test.describe('Cadastro da banca: falha de leitura', () => {
  test('a falha é dita e a nova tentativa abre o cadastro', async ({ page }) => {
    const servidor = new ServidorDoCadastro();
    const codigo = 'uniplus.teste.indisponivel';
    servidor.recusaDaLeitura = problema(500, codigo, 'O cadastro não pôde ser lido.');
    await servidor.instalar(page);
    await page.goto(URL_DO_CADASTRO);
    const falha = aviso(page, 'Não foi possível carregar o cadastro');
    await expect(falha).toContainText('O cadastro não pôde ser lido.');

    servidor.recusaDaLeitura = null;
    await falha.getByRole('button', { name: 'Tentar novamente' }).click();

    await expect(page.getByRole('heading', { name: 'Dados declarados' })).toBeVisible();
  });

  test('cadastro sem acesso não mostra dado algum', async ({ page }) => {
    const servidor = new ServidorDoCadastro();
    servidor.recusaDaLeitura = problema(404, 'uniplus.teste.nao_encontrado', 'Não encontrado.');
    await servidor.instalar(page);

    await page.goto(URL_DO_CADASTRO);

    await expect(aviso(page, 'Não foi possível abrir este cadastro')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dados declarados' })).toHaveCount(0);
  });
});
