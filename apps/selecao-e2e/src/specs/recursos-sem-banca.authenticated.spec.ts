import { expect, test, type Page } from '@playwright/test';
import type { QuemEscolheABancaDoRecursoCodigo } from '@uniplus/shared-data/selecao';
import { problema } from '../support/api-da-lista-da-banca';
import {
  BANCA,
  FASE,
  OUTRA_FASE,
  RECURSO,
  ServidorDosRecursosSemBanca,
  abrirRecursos,
} from '../support/api-dos-recursos-sem-banca';

const encaminhar = (page: Page) =>
  page.getByRole('button', { name: /^Encaminhar o recurso: inscrição 2027000001/ });
const indicar = (page: Page) =>
  page.getByRole('button', { name: /^Indicar banca para o recurso: inscrição 2027000001/ });
const bancaApta = {
  bancaId: BANCA,
  numero: 1,
  nome: 'Banca de teste',
  podeReceber: true,
  periodosDeTrabalho: [
    { numeroDaChamada: 1, iniciaEm: '2027-01-01T12:00:00Z', terminaEm: '2027-01-01T14:00:00Z' },
  ],
};

test.describe('Recursos que aguardam banca', () => {
  test('mostra os dados e encaminha pelo teclado sem escolher banca', async ({ page }) => {
    const servidor = await abrirRecursos(page);
    await expect(page.getByRole('heading', { name: 'Fase Primeira' })).toBeVisible();
    await expect(page.getByText('1 recurso aguarda banca.').first()).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: 'Pessoa Candidata 1' })).toContainText(
      'Heteroidentificação — Resultado',
    );
    await encaminhar(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
    await expect(
      page.locator('[tabindex="-1"]:focus', { hasText: 'Recurso encaminhado' }),
    ).toBeVisible();
    const [envio] = servidor.pedidos('POST');
    expect(envio.caminho).toContain(
      `/julgamentos-de-recurso/${RECURSO.julgamentoId}/encaminhamentos`,
    );
    expect(envio.corpo).toBeNull();
    expect(envio.cabecalhos['idempotency-key']).toBeTruthy();
  });

  for (const escolha of ['SISTEMA', 'UNIDADE'] satisfies `${QuemEscolheABancaDoRecursoCodigo}`[]) {
    test(`oferece só a indicação quando a escolha é ${escolha}`, async ({ page }) => {
      const servidor = new ServidorDosRecursosSemBanca();
      servidor.recursosPorFase[FASE] = [
        {
          ...RECURSO,
          acoes: ['INDICAR_BANCA'],
          quemEscolheABanca: { codigo: escolha, rotulo: escolha },
          bancas: [bancaApta],
        },
      ];
      await abrirRecursos(page, servidor);
      await expect(indicar(page)).toBeVisible();
      await expect(encaminhar(page)).toHaveCount(0);
      await indicar(page).click();
      await page.getByRole('radio', { name: 'Banca de teste' }).check();
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.getByText('Confirme a indicação de Banca de teste.')).toBeVisible();
      expect(servidor.pedidos('POST')).toHaveLength(0);
      await page.getByRole('button', { name: 'Confirmar indicação' }).click();
      await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
      expect(servidor.pedidos('POST')[0].corpo).toEqual({ bancaId: BANCA });
    });
  }

  test('sem ações não mostra botões; sem banca apta informa a situação', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: [], quemEscolheABanca: null },
      {
        ...RECURSO,
        julgamentoId: 'outro',
        numeroInscricao: '2027000002',
        acoes: ['INDICAR_BANCA'],
        bancas: [],
      },
    ];
    await abrirRecursos(page, servidor);
    const linha = page.getByRole('row').filter({ hasText: '2027000001' });
    await expect(linha.getByText('Este recurso ainda não tem banca definida.')).toBeVisible();
    await expect(linha.getByRole('button')).toHaveCount(0);
    await expect(page.getByText('Nenhuma banca pode receber este recurso agora.')).toBeVisible();
  });

  test('mostra as duas ações quando ambas vêm na resposta', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: ['ENCAMINHAR', 'INDICAR_BANCA'], bancas: [bancaApta] },
    ];
    await abrirRecursos(page, servidor);
    await expect(encaminhar(page)).toBeVisible();
    await expect(indicar(page)).toBeVisible();
  });

  test('oculta integrantes da banca recusada e permite escolher a única apta', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[FASE] = [
      {
        ...RECURSO,
        acoes: ['INDICAR_BANCA'],
        quemEscolheABanca: {
          codigo: 'UNIDADE' satisfies `${QuemEscolheABancaDoRecursoCodigo}`,
          rotulo: 'Unidade',
        },
        bancas: [
          bancaApta,
          { bancaId: 'outra', numero: 2, nome: 'Outra banca', podeReceber: false },
        ],
      },
    ];
    await abrirRecursos(page, servidor);
    await indicar(page).focus();
    await expect(indicar(page)).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { name: /Indicar banca para o recurso: inscrição 2027000001/ }),
    ).toBeFocused();
    await expect(indicar(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Pessoa Integrante')).toBeVisible();
    await expect(
      page.getByText('Chamada 1: 01/01/2027 às 09:00 a 01/01/2027 às 11:00', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Não pode receber este recurso.')).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(1);
    await expect(page.getByText('Outra banca')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).focus();
    await page.keyboard.press('Enter');
    await expect(indicar(page)).toBeFocused();
    await expect(indicar(page)).toHaveAttribute('aria-expanded', 'false');
  });

  test('não mostra integrantes da banca que deu o parecer', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: ['INDICAR_BANCA'], bancaDoParecer: bancaApta, bancas: [bancaApta] },
    ];
    await abrirRecursos(page, servidor);
    await indicar(page).click();
    await expect(page.getByRole('radio', { name: 'Banca de teste' })).toBeVisible();
    await expect(page.getByText('Pessoa Integrante')).toHaveCount(0);
  });

  test('recusa sem banca apta mantém o recurso e mostra a resposta', async ({ page }) => {
    const servidor = await abrirRecursos(page);
    servidor.recusaDoEnvio = problema(
      422,
      'uniplus.selecao.recurso.sem_banca_apta',
      'Nenhuma banca pode julgar o recurso.',
    );
    await encaminhar(page).click();
    await expect(page.getByText('Nenhuma banca pode julgar o recurso.')).toBeVisible();
    await expect(page.getByText('O recurso continua recebido.')).toBeVisible();
    await expect(encaminhar(page)).toBeVisible();
  });

  test('resultado incerto permite repetir a mesma operação e chave', async ({ page }) => {
    const servidor = await abrirRecursos(page);
    servidor.recusaDoEnvio = { semResposta: true };
    await encaminhar(page).click();
    await expect(page.getByText('Nada foi gravado.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Repetir envio' }).click();
    await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
    const envios = servidor.pedidos('POST');
    expect(envios).toHaveLength(2);
    expect(envios[1].caminho).toBe(envios[0].caminho);
    expect(envios[1].corpo).toEqual(envios[0].corpo);
    expect(envios[0].cabecalhos['idempotency-key']).toBeTruthy();
    expect(envios[1].cabecalhos['idempotency-key']).toBe(envios[0].cabecalhos['idempotency-key']);
  });

  test('repete a indicação incerta com a mesma banca e chave', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: ['INDICAR_BANCA'], bancas: [bancaApta] },
    ];
    servidor.recusaDoEnvio = { semResposta: true };
    await abrirRecursos(page, servidor);
    await indicar(page).click();
    await page.getByRole('radio', { name: 'Banca de teste' }).check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Confirmar indicação' }).click();
    await expect(page.getByText('Nada foi gravado.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Repetir envio' }).click();
    await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
    const envios = servidor.pedidos('POST');
    expect(envios).toHaveLength(2);
    expect(envios[0].corpo).toEqual({ bancaId: BANCA });
    expect(envios[1].corpo).toEqual(envios[0].corpo);
    expect(envios[1].caminho).toBe(envios[0].caminho);
    expect(envios[0].cabecalhos['idempotency-key']).toBeTruthy();
    expect(envios[1].cabecalhos['idempotency-key']).toBe(envios[0].cabecalhos['idempotency-key']);
  });

  test('enquanto o envio está em andamento um segundo clique não repete o pedido', async ({
    page,
  }) => {
    const servidor = await abrirRecursos(page);
    let liberar!: () => void;
    const espera = new Promise<void>((resolve) => {
      liberar = resolve;
    });
    let recebidos = 0;
    await page.route(/\/encaminhamentos$/, async (route) => {
      recebidos += 1;
      await espera;
      await route.fallback();
    });
    await encaminhar(page).click();
    await expect(encaminhar(page)).toHaveAttribute('aria-disabled', 'true');
    await encaminhar(page).hover();
    await page.mouse.down();
    await page.mouse.up();
    expect(recebidos).toBe(1);
    liberar();
    await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
    expect(servidor.pedidos('POST')).toHaveLength(1);
  });

  test('recusa em uma fase preserva a outra e informa total parcial', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[OUTRA_FASE] = [];
    servidor.recusasPorFase[OUTRA_FASE] = problema(
      403,
      'uniplus.auth.sem_permissao',
      'Sem acesso.',
    );
    await abrirRecursos(page, servidor);
    await expect(page.getByRole('heading', { name: 'Fase Segunda' })).toBeVisible();
    await expect(
      page.getByText('Você não tem permissão para ver os recursos que aguardam banca.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Total parcial/)).toBeVisible();
    await expect(encaminhar(page)).toBeVisible();
  });

  test('a paginação de uma fase não altera a outra', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.porPagina = 1;
    servidor.recursosPorFase[FASE] = [
      RECURSO,
      { ...RECURSO, julgamentoId: 'segundo', numeroInscricao: '2027000002' },
    ];
    servidor.recursosPorFase[OUTRA_FASE] = [
      { ...RECURSO, julgamentoId: 'terceiro', numeroInscricao: '2027000003' },
    ];
    await abrirRecursos(page, servidor);
    const primeira = page.getByRole('region', { name: 'Fase Primeira' });
    const segunda = page.getByRole('region', { name: 'Fase Segunda' });
    await expect(segunda.getByText('2027000003')).toBeVisible();
    await primeira.getByRole('button', { name: 'Próximo' }).click();
    await expect(primeira.getByText('2027000002')).toBeVisible();
    await expect(segunda.getByText('2027000003')).toBeVisible();
    expect(servidor.pedidos('GET').filter((p) => p.caminho.includes(OUTRA_FASE))).toHaveLength(1);
  });

  test('indicação recusada mantém o recurso e mostra as recusas', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: ['INDICAR_BANCA'], bancas: [bancaApta] },
    ];
    servidor.recusaDoEnvio = problema(
      422,
      'uniplus.selecao.recurso.banca_nao_apta',
      'A banca indicada não pode julgar este recurso.',
      [
        { code: 'uniplus.teste.primeira', message: 'Primeira recusa.' },
        { code: 'uniplus.teste.segunda', message: 'Segunda recusa.' },
      ],
    );
    await abrirRecursos(page, servidor);
    await indicar(page).click();
    await page.getByRole('radio', { name: 'Banca de teste' }).check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: ['INDICAR_BANCA'], bancas: [{ ...bancaApta, podeReceber: false }] },
    ];
    await page.getByRole('button', { name: 'Confirmar indicação' }).click();
    await expect(page.getByText('Nada foi gravado.')).toBeVisible();
    await expect(page.getByText('Nenhuma banca pode receber este recurso agora.')).toBeVisible();
    await expect(page.getByText('Primeira recusa.')).toBeVisible();
    await expect(page.getByText('Segunda recusa.')).toBeVisible();
    await expect(indicar(page)).toBeVisible();
  });

  test('indicação recusada mostra a mensagem da API e atualiza a banca', async ({ page }) => {
    const servidor = new ServidorDosRecursosSemBanca();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: ['INDICAR_BANCA'], bancas: [bancaApta] },
    ];
    servidor.recusaDoEnvio = problema(
      422,
      'uniplus.selecao.recurso.banca_nao_apta',
      'A banca indicada não pode julgar este recurso.',
    );
    await abrirRecursos(page, servidor);
    await indicar(page).click();
    await page.getByRole('radio', { name: 'Banca de teste' }).check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    servidor.recursosPorFase[FASE] = [
      { ...RECURSO, acoes: ['INDICAR_BANCA'], bancas: [{ ...bancaApta, podeReceber: false }] },
    ];
    await page.getByRole('button', { name: 'Confirmar indicação' }).click();
    await expect(page.getByText('A banca indicada não pode julgar este recurso.')).toBeVisible();
    await expect(page.getByText('Nada foi gravado.')).toBeVisible();
    await expect(page.getByText('Nenhuma banca pode receber este recurso agora.')).toBeVisible();
    await expect(indicar(page)).toBeVisible();
  });

  test('outro encaminhamento atualiza a lista', async ({ page }) => {
    const servidor = await abrirRecursos(page);
    await expect(encaminhar(page)).toBeVisible();
    servidor.recursosPorFase[FASE] = [];
    servidor.recusaDoEnvio = problema(
      409,
      'uniplus.selecao.recurso.ja_encaminhado',
      'O recurso já foi encaminhado.',
    );
    await encaminhar(page).click();
    await expect(page.getByText('O recurso já foi encaminhado.')).toBeVisible();
    await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
  });

  test('sem a permissão de indicar não consulta', async ({ page }) => {
    const servidor = await abrirRecursos(page, new ServidorDosRecursosSemBanca([]));
    await expect(page).toHaveURL(/acesso-negado/);
    expect(servidor.pedidos('GET')).toEqual([]);
  });

  test('sem a permissão de consultar não acessa a tela', async ({ page }) => {
    const servidor = await abrirRecursos(
      page,
      new ServidorDosRecursosSemBanca(['selecao:bancas:indicar']),
    );
    await expect(page).toHaveURL(/acesso-negado/);
    expect(servidor.pedidos('GET')).toEqual([]);
  });

  test('nome, inscrição e item contestado não vão ao endereço nem ao registro', async ({
    page,
  }) => {
    const registro: string[] = [];
    page.on('console', (mensagem) => registro.push(mensagem.text()));
    await abrirRecursos(page);
    await encaminhar(page).click();
    await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
    expect(`${page.url()} ${registro.join(' ')}`).not.toMatch(
      /2027000001|Pessoa Candidata|Heteroidentificação/,
    );
  });
});
