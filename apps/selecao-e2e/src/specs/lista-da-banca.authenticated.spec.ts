import { expect, test } from '@playwright/test';
import {
  BANCA,
  CHAMADA_1,
  CHAMADA_2,
  URL_DA_LISTA,
  cadastroDaBanca,
  cadastroSemNumeroDaChamada,
  cadastrosVariados,
} from '../fixtures/lista-da-banca';
import { ServidorDaListaDaBanca, problema } from '../support/api-da-lista-da-banca';
import {
  abrirListaDaBanca,
  aviso,
  botaoDeAssumir,
  celula,
  codigosDaRecusa,
  filtro,
  mensagensDaRecusa,
} from '../support/tela-da-lista-da-banca';

const DUAS_CHAMADAS = [CHAMADA_1, CHAMADA_2];
const NO_LIMITE =
  'Você já tem 1 cadastro em análise. Nesta banca cada pessoa fica com no máximo 1 cadastro em análise.';
const SEM_PERMISSAO = 'Os cadastros desta chamada ainda não podem ser assumidos.';

test.describe('Cadastros da banca: lista e filtros', () => {
  test('o título é o nome da banca, e a trilha e a tabela falam dos cadastros dela', async ({
    page,
  }) => {
    await abrirListaDaBanca(page);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(BANCA.nome);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
      'Cadastros da banca',
    );
    await expect(page.getByRole('table', { name: 'Cadastros da banca' })).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('Análise documental');
  });

  test('lista os cadastros com o que a pessoa tem em análise, o limite e o total', async ({
    page,
  }) => {
    const servidor = await abrirListaDaBanca(page, { cadastros: cadastrosVariados() });

    await expect(page.getByRole('row')).toHaveCount(4);
    await expect(celula(page, 2, 1)).toHaveText('Escola pública');
    await expect(celula(page, 2, 2)).toHaveText('2');
    await expect(celula(page, 1, 3)).toHaveText('Disponível');
    await expect(celula(page, 3, 3)).toHaveText('Em análise, com você');
    await expect(page.getByText('Você tem 1 cadastro em análise.')).toBeVisible();
    await expect(page.getByText('Chamada 1: no máximo 5 cadastros em análise')).toBeVisible();
    await expect(page.getByText('Total: 3')).toBeVisible();
    const [pedido] = servidor.pedidos('GET', '/avaliacoes');
    expect(Object.fromEntries(pedido.consulta)).toEqual({ limit: '20', include_total: 'true' });
  });

  for (const [campo, opcao, parametro, valor, linhas] of [
    ['Situação', 'Em análise', 'situacao', 'EM_ANALISE', 1],
    ['Modalidade', 'Escola pública', 'modalidade', 'EP', 1],
    ['Chamada', 'Chamada 2', 'chamadaId', 'c2', 1],
    ['Cadastros', 'Só os meus', 'atribuidaAMim', 'true', 1],
  ] as const) {
    test(`o filtro de ${campo} é enviado à API e reduz a lista`, async ({ page }) => {
      const opcoes = { cadastros: cadastrosVariados(), chamadas: DUAS_CHAMADAS };
      const servidor = await abrirListaDaBanca(page, opcoes);

      await filtro(page, campo).selectOption({ label: opcao });

      await expect(page.getByRole('row')).toHaveCount(linhas + 1);
      expect(servidor.pedidos('GET', '/avaliacoes').at(-1)?.consulta.get(parametro)).toBe(valor);
    });
  }

  test('filtro sem resultado permite limpar e voltar à lista inteira', async ({ page }) => {
    await abrirListaDaBanca(page, { cadastros: [cadastroDaBanca(1)] });
    await filtro(page, 'Situação').selectOption({ label: 'Em análise' });
    await expect(page.getByText('Nenhum cadastro com estes filtros')).toBeVisible();

    await page.getByRole('button', { name: 'Limpar filtros' }).click();

    await expect(page.getByRole('row')).toHaveCount(2);
    await expect(filtro(page, 'Situação')).toHaveValue('');
    await expect(filtro(page, 'Situação')).toBeFocused();
  });

  test('banca sem cadastro diz que não há nenhum e não oferece limpar filtro', async ({ page }) => {
    await abrirListaDaBanca(page, { cadastros: [] });

    await expect(page.getByRole('heading', { name: 'Nenhum cadastro nesta banca' })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Limpar filtros' })).toHaveCount(0);
  });

  test('a página seguinte é pedida pelo cursor que a API informou', async ({ page }) => {
    const opcoes = { cadastros: cadastrosVariados(), porPagina: 2 };
    const servidor = await abrirListaDaBanca(page, opcoes);
    await expect(page.getByRole('row')).toHaveCount(3);

    await page.getByRole('button', { name: 'Próximo' }).click();

    await expect(page.getByRole('row')).toHaveCount(2);
    expect(servidor.pedidos('GET', '/avaliacoes').at(-1)?.consulta.get('cursor')).toBe('2');
  });
});

test.describe('Cadastros da banca: chamada sem número e sem a data de início', () => {
  const SEM_NUMERO = { id: 'c1', permiteAssumir: true, limite: 5 };

  test('mostra a lista sem número da chamada e permite assumir', async ({ page }) => {
    const cadastros = [cadastroSemNumeroDaChamada(1)];
    await abrirListaDaBanca(page, { cadastros, chamadas: [SEM_NUMERO] });

    await expect(celula(page, 1, 2)).toHaveText('Não informada');
    await expect(filtro(page, 'Chamada')).toHaveCount(0);
    await expect(page.getByText('No máximo 5 cadastros em análise por pessoa.')).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('undefined');
    await botaoDeAssumir(page).click();
    await expect(aviso(page, 'Cadastro assumido')).toContainText(
      'Cadastro assumido: inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência. Ele está com você.',
    );
  });

  test('resumo sem o campo analiseComecaEm não inventa data para explicar a recusa', async ({
    page,
  }) => {
    const chamadas = [{ ...SEM_NUMERO, permiteAssumir: false }];
    await abrirListaDaBanca(page, { cadastros: [cadastroSemNumeroDaChamada(1)], chamadas });

    await expect(botaoDeAssumir(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(botaoDeAssumir(page)).toHaveAccessibleDescription(SEM_PERMISSAO);
  });
});

test.describe('Cadastros da banca: assumir um cadastro', () => {
  test('assume, anuncia e mostra o cadastro com a pessoa', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page);

    await botaoDeAssumir(page).click();

    await expect(aviso(page, 'Cadastro assumido')).toContainText(
      'Cadastro assumido: inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1. Ele está com você.',
    );
    await expect(celula(page, 1, 3)).toHaveText('Em análise, com você');
    await expect(page.getByText('Você tem 1 cadastro em análise.')).toBeVisible();
    const [envio] = servidor.pedidos('POST', '/assuncao');
    expect(envio.corpo).toBeNull();
    expect(envio.cabecalhos['idempotency-key']).toBeTruthy();
  });

  test('cadastro já assumido por outra pessoa: explica e relê a lista', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page);
    const codigo = 'uniplus.selecao.avaliacao.ja_atribuida';
    servidor.recusaDoEnvio = problema(409, codigo, 'Este cadastro já está atribuído.');
    servidor.alterar(cadastroDaBanca(1).avaliacaoId, { situacao: 'EM_ANALISE' });

    await botaoDeAssumir(page).click();

    await expect(mensagensDaRecusa(page)).toHaveText([
      'Este cadastro já está com uma pessoa avaliadora.',
    ]);
    await expect(codigosDaRecusa(page)).toHaveText([codigo]);
    await expect(page.getByText('A lista foi atualizada.')).toBeVisible();
    await expect(celula(page, 1, 4)).toHaveText('Sem ação');
  });

  test('recusa com várias causas mostra todas, na ordem da API', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page);
    const causas = [
      { code: 'uniplus.selecao.avaliacao.periodo_de_envio_aberto', message: 'O prazo não acabou.' },
      { code: 'uniplus.selecao.banca.nao_permite_assumir', message: 'A banca não permite.' },
      { code: 'uniplus.selecao.avaliacao.limite_atingido', message: 'Limite atingido.' },
    ];
    servidor.recusaDoEnvio = problema(422, causas[0].code, causas[0].message, causas);

    await botaoDeAssumir(page).click();

    await expect(mensagensDaRecusa(page)).toHaveText([
      causas[0].message,
      'Nesta banca quem avalia não escolhe os cadastros. Peça a atribuição à presidência.',
      causas[2].message,
    ]);
    await expect(codigosDaRecusa(page)).toHaveText(causas.map((causa) => causa.code));
    await expect(celula(page, 1, 3)).toHaveText('Disponível');
  });

  test('sem resposta, segura os outros e repete o envio com a mesma chave', async ({ page }) => {
    const cadastros = [cadastroDaBanca(1), cadastroDaBanca(2)];
    const servidor = await abrirListaDaBanca(page, { cadastros });
    servidor.envioSemResposta = true;
    await botaoDeAssumir(page).click();
    await expect(page.getByText('Este é o envio anterior, sem confirmação')).toBeVisible();
    await expect(botaoDeAssumir(page, 2)).toHaveAccessibleDescription(/envio sem confirmação/);

    servidor.envioSemResposta = false;
    await page.getByRole('button', { name: 'Repetir envio' }).click();

    await expect(aviso(page, 'Cadastro assumido')).toBeVisible();
    const chaves = servidor
      .pedidos('POST', '/assuncao')
      .map((p) => p.cabecalhos['idempotency-key']);
    expect(new Set(chaves).size).toBe(1);
    expect(chaves.length).toBeGreaterThan(1);
  });

  test('com o limite atingido, explica no botão e não envia', async ({ page }) => {
    const cadastros = [
      cadastroDaBanca(1),
      cadastroDaBanca(2, { situacao: 'EM_ANALISE', atribuidaAMim: true }),
    ];
    const chamadas = [{ ...CHAMADA_1, limite: 1 }];
    const servidor = await abrirListaDaBanca(page, { cadastros, chamadas });

    await expect(botaoDeAssumir(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(botaoDeAssumir(page)).toHaveAccessibleDescription(NO_LIMITE);
    await botaoDeAssumir(page).press('Enter');
    await page.getByRole('button', { name: 'Atualizar lista' }).click();
    await expect.poll(() => servidor.pedidos('GET', '/avaliacoes').length).toBe(2);
    expect(servidor.pedidos('POST', '/assuncao')).toEqual([]);
  });

  test('antes do início da análise, diz em que dia ela começa', async ({ page }) => {
    const analiseComecaEm = '2099-02-01';
    const chamadas = [{ ...CHAMADA_1, analiseComecaEm, permiteAssumir: false }];

    await abrirListaDaBanca(page, { chamadas });

    await expect(botaoDeAssumir(page)).toHaveAccessibleDescription(
      'A análise dos cadastros desta chamada ainda não começou. Ela começa em 01/02/2099.',
    );
  });
});

test.describe('Cadastros da banca: falha de leitura e acesso', () => {
  test('falha na lista é dita e a nova tentativa traz os cadastros', async ({ page }) => {
    const servidor = new ServidorDaListaDaBanca();
    servidor.listaIndisponivel = true;
    await servidor.instalar(page);
    await page.goto(URL_DA_LISTA);
    const falha = aviso(page, 'Não foi possível carregar os cadastros');
    await expect(falha).toContainText('Os cadastros não puderam ser lidos.');

    servidor.listaIndisponivel = false;
    await falha.getByRole('button', { name: 'Tentar novamente' }).click();

    await expect(page.getByRole('row')).toHaveCount(2);
  });

  test('sem as regras da banca, não deixa assumir até lê-las', async ({ page }) => {
    const servidor = new ServidorDaListaDaBanca();
    servidor.resumoIndisponivel = true;
    await servidor.instalar(page);
    await page.goto(URL_DA_LISTA);
    await expect(botaoDeAssumir(page)).toHaveAccessibleDescription(/regras desta chamada não/);

    servidor.resumoIndisponivel = false;
    const falha = aviso(page, 'Não foi possível carregar as regras da banca');
    await falha.getByRole('button', { name: 'Tentar novamente' }).click();

    await expect(botaoDeAssumir(page)).not.toHaveAttribute('aria-disabled', 'true');
  });

  test('quem não está designado na banca não abre a tela nem lê cadastros', async ({ page }) => {
    const servidor = new ServidorDaListaDaBanca({ semDesignacao: true });
    await servidor.instalar(page);

    await page.goto(URL_DA_LISTA);

    await expect(page).toHaveURL(/acesso-negado/);
    expect(servidor.recebidos.filter((p) => p.caminho.includes('/bancas/'))).toEqual([]);
  });
});
