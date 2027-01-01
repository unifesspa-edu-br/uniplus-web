import { expect, test, type Page } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA } from '@uniplus/shared-e2e';
import type {
  SituacaoDaAnaliseDaPessoaCodigo,
  TipoDeBancaCodigo,
} from '@uniplus/shared-data/selecao';
import type {
  PapelDaPublicacaoPrevistaCodigo,
  RecursoDaInscricaoDto,
  ResultadoDaInscricaoDto,
  SituacaoNoCursoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  cabecalhosDeCors,
  inscricaoSimulada,
  simularMinhasInscricoes,
} from '../support/minhas-inscricoes-simuladas';
import { PRAZO_ID, simularRecurso } from '../support/recurso-api-simulada';
import { abrirInscricoes, tabularAte } from '../support/recurso-na-tela';

const prazo = {
  inicioDaAdmissao: '2027-01-26T21:00:00Z',
  inicioDaContagem: '2027-01-27T03:00:00Z',
  encerraEm: '2027-01-29T03:00:00Z',
};
const resultado: ResultadoDaInscricaoDto = {
  publicacao: {
    atoId: '0199e000-0000-7000-8000-0000000026a1',
    tipoCodigo: 'RESULTADO_CLASSIFICACAO',
    tipoNome: 'Resultado da classificação',
    ciclo: 1,
    publicadoEm: '2027-01-26T21:00:00Z',
    papel: { codigo: 'PRELIMINAR' as PapelDaPublicacaoPrevistaCodigo, rotulo: 'Preliminar' },
  },
  participou: true,
  cursos: [
    {
      opcao: 1,
      curso: 'Física (Licenciatura) — Unidade Exemplo — Marabá — Noturno',
      situacao: { codigo: 'CLASSIFICADA' as SituacaoNoCursoCodigo, rotulo: 'Classificada' },
      modalidadeDaVaga: { codigo: 'AMPLA', nome: 'Ampla concorrência' },
    },
    {
      opcao: 2,
      curso: 'Matemática (Licenciatura) — Unidade Exemplo — Marabá — Matutino',
      situacao: {
        codigo: 'CLASSIFICADA_EM_OUTRO_CURSO' as SituacaoNoCursoCodigo,
        rotulo: 'Classificada em outro curso',
      },
      modalidadeDaVaga: null,
    },
  ],
  parecer: null,
  responsavel: null,
  prazoDeRecurso: { prazoDeRecursoId: PRAZO_ID, prazo },
  habilitacao: null,
};

const resultadoDaHabilitacao: ResultadoDaInscricaoDto = {
  ...resultado,
  publicacao: { ...resultado.publicacao, tipoNome: 'Resultado da habilitação' },
  participou: null,
  cursos: [],
  habilitacao: {
    chamadaNumero: 1,
    analises: [
      {
        assunto: {
          codigo: 'BANCA_ANALISE_DOCUMENTAL' as TipoDeBancaCodigo.BANCA_ANALISE_DOCUMENTAL,
          rotulo: 'Documentos',
        },
        situacao: {
          codigo: 'INDEFERIDA' as SituacaoDaAnaliseDaPessoaCodigo.INDEFERIDA,
          rotulo: 'Indeferida',
        },
        banca: { codigo: 'BANCA', nome: 'Banca de exemplo' },
        motivos: [
          {
            codigo: 'NAO_ENVIOU',
            descricao: 'Documento não enviado no prazo',
            itensDoEdital: ['3.1'],
            texto: 'Não houve envio no prazo previsto.',
            documento: { exigencia: 'Comprovante', pessoa: 'Familiar' },
          },
        ],
      },
    ],
  },
};

async function simularResultados(
  page: Page,
  resultados: readonly ResultadoDaInscricaoDto[],
): Promise<void> {
  await page.route(/\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/resultados$/, (rota) =>
    rota.request().method() === 'OPTIONS'
      ? rota.fulfill({ status: 204, headers: cabecalhosDeCors(rota.request()) })
      : rota.fulfill({ headers: cabecalhosDeCors(rota.request()), json: resultados }),
  );
}

const recursoEncerrado: RecursoDaInscricaoDto = {
  prazoDeRecursoId: PRAZO_ID,
  resultado: {
    tipoCodigo: 'RESULTADO_CLASSIFICACAO',
    tipoNome: 'Resultado da classificação',
    ciclo: 1,
    publicadoEm: '2027-01-26T21:00:00Z',
  },
  prazo,
  decisoesContestaveis: [],
  recurso: null,
  podeApresentar: false,
  podeAlterar: false,
  impedimento: { codigo: 'PRAZO_ENCERRADO', mensagem: 'O prazo do recurso terminou.' },
};

async function simularPrazoEncerrado(page: Page): Promise<void> {
  await page.route(/\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/recursos$/, (rota) =>
    rota.request().method() === 'OPTIONS'
      ? rota.fulfill({ status: 204, headers: cabecalhosDeCors(rota.request()) })
      : rota.fulfill({ headers: cabecalhosDeCors(rota.request()), json: [recursoEncerrado] }),
  );
}

for (const largura of [1280, 320]) {
  test(`mostra a habilitação e associa o recurso em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularRecurso(page);
    await simularResultados(page, [resultadoDaHabilitacao]);
    await abrirInscricoes(page);
    const area = page.locator('ptl-resultado-da-inscricao');
    await expect(area).toContainText('Documento não enviado no prazo');
    await expect(area).toContainText('Documento não aceito: Comprovante');
    await expect(area).toContainText('Pessoa: Familiar');
    await expect(area).not.toContainText('Banca de exemplo');
    await expect(area).not.toContainText('A situação não está disponível');
    await expect(area.getByRole('link', { name: /^Apresentar recurso/ })).toHaveCount(1);
    expect(await horizontalOverflow(page)).toEqual([]);
    expect(
      (await runAxeWcagAA(page, { include: 'ptl-resultado-da-inscricao' })).violations,
    ).toEqual([]);
  });
  test(`mostra os dois cursos em ordem e verifica acessibilidade em ${largura} pixels`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularRecurso(page);
    await simularResultados(page, [resultado]);
    await abrirInscricoes(page);
    const area = page.locator('ptl-resultado-da-inscricao');
    const itens = area.locator('article > ul > li');
    await expect(itens).toHaveCount(2);
    await expect(itens.nth(0)).toHaveText(
      /1ª opção: Física .* — Classificada\s*— Vaga: Ampla concorrência/,
    );
    await expect(itens.nth(1)).toHaveText(/2ª opção: Matemática .* — Classificada em outro curso/);
    expect(await horizontalOverflow(page)).toEqual([]);
    expect(
      (await runAxeWcagAA(page, { include: 'ptl-resultado-da-inscricao' })).violations,
    ).toEqual([]);
  });

  test(`mostra um único curso em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
    await simularResultados(page, [
      { ...resultado, cursos: [resultado.cursos[0]], prazoDeRecurso: null },
    ]);
    await abrirInscricoes(page);
    const itens = page.locator('ptl-resultado-da-inscricao article > ul > li');
    await expect(itens).toHaveCount(1);
    await expect(itens.first()).toContainText('1ª opção: Física');
    await expect(itens.first()).toContainText('Classificada');
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test(`mostra eliminação e parecer em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
    await simularResultados(page, [
      {
        ...resultado,
        prazoDeRecurso: null,
        cursos: [
          {
            ...resultado.cursos[0],
            situacao: { codigo: 'ELIMINADA' as SituacaoNoCursoCodigo, rotulo: 'Eliminada' },
            modalidadeDaVaga: null,
          },
        ],
        parecer: {
          motivo: { codigo: 'NOTA', nome: 'Nota insuficiente' },
          itensDescumpridos: ['Item 3.1', 'Item 3.2'],
          texto: 'A nota ficou abaixo do mínimo previsto.',
        },
      },
    ]);
    await abrirInscricoes(page);
    const area = page.locator('ptl-resultado-da-inscricao');
    await expect(area.locator('article > ul > li').first()).toContainText('Eliminada');
    await expect(area).toContainText('Motivo: Nota insuficiente');
    await expect(
      area.getByRole('list', { name: 'Itens do edital descumpridos' }).getByRole('listitem'),
    ).toHaveText(['Item 3.1', 'Item 3.2']);
    await expect(area).toContainText('A nota ficou abaixo do mínimo previsto.');
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  for (const [participou, mensagem] of [
    [false, 'Não participou do cálculo.'],
    [null, 'A situação não está disponível aqui. Consulte o documento publicado.'],
  ] as const) {
    test(`mostra participação ${participou} em ${largura} pixels`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 720 });
      await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
      await simularResultados(page, [
        { ...resultado, participou, cursos: [], prazoDeRecurso: null },
      ]);
      await abrirInscricoes(page);
      const area = page.locator('ptl-resultado-da-inscricao');
      await expect(area.getByText(mensagem)).toBeVisible();
      await expect(area).not.toContainText('Não classificada');
      expect(await horizontalOverflow(page)).toEqual([]);
    });
  }

  test(`não mostra resultado antes da divulgação em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
    const leituras = Promise.all([
      page.waitForResponse(
        (resposta) =>
          resposta.url().endsWith('/inscricao/resultados') && resposta.request().method() === 'GET',
      ),
      page.waitForResponse(
        (resposta) =>
          resposta.url().endsWith('/inscricao/recursos') && resposta.request().method() === 'GET',
      ),
    ]);
    await abrirInscricoes(page);
    await leituras;
    const area = page.locator('ptl-resultado-da-inscricao');
    await expect(area.getByText('Carregando os resultados...')).toHaveCount(0);
    await expect(area.getByText('Carregando os recursos...')).toHaveCount(0);
    await expect(area.getByRole('heading', { name: 'Resultados e recursos' })).toHaveCount(0);
    await expect(area.locator('article, a')).toHaveCount(0);
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test(`abre o formulário do recurso pelo teclado em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularRecurso(page);
    await simularResultados(page, [resultadoDaHabilitacao]);
    await abrirInscricoes(page);
    const apresentar = page.getByRole('link', {
      name: /^Apresentar recurso ?: Resultado da habilitação — Preliminar , Processo de teste$/,
    });
    await tabularAte(page, apresentar);
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('checkbox', { name: 'Classificação (Resultado Final)' }),
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: /Justificativa/ })).toBeVisible();
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test(`mostra impedimento no prazo encerrado em ${largura} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularRecurso(page);
    await simularResultados(page, [resultado]);
    await simularPrazoEncerrado(page);
    await abrirInscricoes(page);
    const area = page.locator('ptl-resultado-da-inscricao');
    await expect(area.getByText('O prazo do recurso terminou.')).toBeVisible();
    await expect(
      area.getByRole('link', { name: /Apresentar recurso|Alterar recurso/ }),
    ).toHaveCount(0);
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test(`consulta recurso enviado e comprovante após o prazo em ${largura} pixels`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    const api = await simularRecurso(page);
    api.apresentado = true;
    api.prazoEncerrado = true;
    await simularResultados(page, [resultado]);
    await abrirInscricoes(page);
    const area = page.locator('ptl-resultado-da-inscricao');
    await expect(area.getByText('O prazo do recurso terminou.')).toBeVisible();
    await area.getByRole('link', { name: /^Ver recurso ?:/ }).click();
    await expect(page).toHaveURL(new RegExp(`/recursos/${PRAZO_ID}$`));
    await page.getByRole('link', { name: 'Ver comprovante e versões enviadas' }).click();
    await expect(page.getByRole('button', { name: 'Imprimir comprovante' })).toBeVisible();
    expect(await horizontalOverflow(page)).toEqual([]);
  });
}

test('mostra o resultado nos cards sem violação de acessibilidade', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await simularRecurso(page);
  await simularResultados(page, [resultadoDaHabilitacao]);
  await abrirInscricoes(page);
  await expect(page.getByRole('heading', { name: 'Resultado da habilitação' })).toBeVisible();
  await page.getByRole('button', { name: 'Cards' }).click();
  await expect(
    page
      .locator('.inscricoes-grid ptl-resultado-da-inscricao')
      .getByText('Documento não aceito: Comprovante', { exact: false }),
  ).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual([]);
  expect((await runAxeWcagAA(page, { include: 'ptl-resultado-da-inscricao' })).violations).toEqual(
    [],
  );
});
