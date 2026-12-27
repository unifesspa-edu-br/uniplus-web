import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { assertReflowContract, mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import type { ConvocacaoDaChamadaDto, VinculosDaPropostaDto } from '@uniplus/shared-data/ingresso';
import type { ResultadoDaVerificacaoDeVinculos } from '@uniplus/shared-data/selecao';
import {
  ENDERECO_DA_FASE,
  ENDERECO_DO_DETALHE,
  simularApiDasChamadas,
} from '../support/api-das-chamadas';

const PERMISSOES = [
  'ingresso:chamadas:consultar',
  'ingresso:convocacoes:consultar',
  'ingresso:chamadas:publicar',
];
const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
};
type Situacao = NonNullable<ConvocacaoDaChamadaDto['vinculoAtivo']>;
const SITUACOES: Situacao[] = [
  { codigo: 'SEM_VINCULO' as Situacao['codigo'], rotulo: 'Sem vínculo' },
  { codigo: 'COM_VINCULO' as Situacao['codigo'], rotulo: 'Com vínculo' },
  { codigo: 'PENDENTE' as Situacao['codigo'], rotulo: 'Ainda não verificado' },
  { codigo: 'PENDENTE' as Situacao['codigo'], rotulo: 'Consulta indisponível' },
];
const CONVOCACAO = {
  curso: {
    ofertaCursoId: '01960000-0000-7000-0000-00000000aaa1',
    codigo: 'MED',
    nome: 'Medicina',
  },
  modalidadeCodigo: 'AC',
  modalidadeNome: 'Ampla concorrência',
  tipo: { codigo: 'VAGA' as ConvocacaoDaChamadaDto['tipo']['codigo'], rotulo: 'Vaga' },
  situacao: {
    codigo: 'PENDENTE' as ConvocacaoDaChamadaDto['situacao']['codigo'],
    rotulo: 'Pendente',
  },
};

function convocados(situacoes: Situacao[]): ConvocacaoDaChamadaDto[] {
  return situacoes.map((vinculoAtivo, indice) => ({
    ...CONVOCACAO,
    id: `01960000-0000-7000-0000-00000000070${indice + 1}`,
    numeroInscricao: `2027-00010${indice + 1}`,
    posicao: indice + 1,
    vinculoAtivo,
  }));
}

async function responder(route: Route, tipo: string, corpo: unknown): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CABECALHOS });
    return;
  }
  await route.fulfill({
    status: 200,
    headers: CABECALHOS,
    contentType: `application/vnd.uniplus.${tipo}.v1+json`,
    body: JSON.stringify(corpo),
  });
}

async function tabularAte(page: Page, alvo: Locator): Promise<void> {
  await expect(alvo).toBeVisible();
  for (let passo = 0; passo < 60; passo += 1) {
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(alvo).toBeFocused();
}

/** Em tela estreita a tabela empilha, e o nome da célula passa a começar pelo rótulo da coluna. */
function celula(tabela: Locator, texto: string): Locator {
  return tabela.getByRole('cell', { name: new RegExp(`${texto}$`) });
}

test.describe('situação do vínculo dos convocados', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime('2027-02-03T12:00:00Z');
    await mockPermissoesEfetivas(page, PERMISSOES);
    await simularApiDasChamadas(page);
  });

  for (const largura of [320, 1280]) {
    test(`verifica uma vez por clique e mantém o foco em ${largura} px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 720 });
      let leituras = 0;
      let comandos = 0;
      let liberar: (() => void) | undefined;
      const espera = new Promise<void>((resolve) => {
        liberar = resolve;
      });
      await page.route(
        (url) => url.pathname.endsWith('/convocacoes'),
        async (route) => {
          if (route.request().method() !== 'OPTIONS') leituras += 1;
          await responder(route, 'convocacao-da-chamada', convocados(SITUACOES));
        },
      );
      await page.route(
        (url) => url.pathname.endsWith('/consulta-de-vinculo'),
        async (route) => {
          if (route.request().method() === 'OPTIONS') return responder(route, '', null);
          comandos += 1;
          if (comandos === 1) await espera;
          const resultado: ResultadoDaVerificacaoDeVinculos =
            comandos === 1 ? { verificadas: 500, pendentes: 2 } : { verificadas: 2, pendentes: 0 };
          await responder(route, 'consulta-de-vinculo-dos-convocados', resultado);
        },
      );
      await page.goto(ENDERECO_DO_DETALHE);
      const tabela = page.getByRole('table', { name: 'Convocados', exact: true });
      for (const situacao of SITUACOES) await expect(celula(tabela, situacao.rotulo)).toBeVisible();
      const botao = page.getByRole('button', { name: 'Verificar vínculos pendentes', exact: true });
      await tabularAte(page, botao);
      await page.keyboard.press('Enter');
      await expect(
        page.getByRole('status').filter({ hasText: 'O pedido pode levar cerca de 15 segundos' }),
      ).toBeVisible();
      await expect(botao).toHaveAttribute('aria-disabled', 'true');
      await expect(botao).toBeFocused();
      await page.keyboard.press('Enter');
      expect(comandos).toBe(1);
      expect((await runAxeWcagAA(page)).violations).toEqual([]);
      liberar?.();
      await expect(
        page
          .getByRole('status')
          .filter({ hasText: 'Pedido concluído: 500 pessoas verificadas, 2 pendentes.' }),
      ).toBeVisible();
      await expect.poll(() => leituras).toBe(2);
      expect(comandos).toBe(1);
      const novamente = page.getByRole('button', { name: 'Verificar de novo', exact: true });
      await expect(novamente).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(
        page.getByRole('status').filter({ hasText: '2 pessoas verificadas, 0 pendentes.' }),
      ).toBeVisible();
      await expect.poll(() => leituras).toBe(3);
      expect(comandos).toBe(2);
      await expect(celula(tabela, 'Sem vínculo')).toBeVisible();
      await expect(botao).toBeFocused();
      // Por último: a conferência abre o menu lateral e tira o foco de onde estava.
      await assertReflowContract(page);
    });
  }

  test('oferece nova tentativa quando o sistema acadêmico não responde', async ({ page }) => {
    await page.route(
      (url) => url.pathname.endsWith('/convocacoes'),
      (route) => responder(route, 'convocacao-da-chamada', convocados([SITUACOES[2]])),
    );
    await page.route(
      (url) => url.pathname.endsWith('/consulta-de-vinculo'),
      (route) =>
        responder(route, 'consulta-de-vinculo-dos-convocados', {
          verificadas: 0,
          pendentes: 1,
        } satisfies ResultadoDaVerificacaoDeVinculos),
    );
    await page.goto(ENDERECO_DO_DETALHE);
    await page.getByRole('button', { name: 'Verificar vínculos pendentes', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'O sistema acadêmico não respondeu.' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Verificar de novo', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Ainda não verificado' })).toBeVisible();
  });

  test('retira a ação e leva o foco ao título quando a releitura é recusada', async ({ page }) => {
    let leituras = 0;
    await page.route(
      (url) => url.pathname.endsWith('/convocacoes'),
      async (route) => {
        if (route.request().method() !== 'OPTIONS') leituras += 1;
        if (leituras < 2)
          return responder(route, 'convocacao-da-chamada', convocados([SITUACOES[2]]));
        await route.fulfill({
          status: 404,
          headers: CABECALHOS,
          contentType: 'application/problem+json',
          body: JSON.stringify({ title: 'Lista não encontrada', status: 404 }),
        });
      },
    );
    await page.route(
      (url) => url.pathname.endsWith('/consulta-de-vinculo'),
      (route) =>
        responder(route, 'consulta-de-vinculo-dos-convocados', {
          verificadas: 1,
          pendentes: 0,
        } satisfies ResultadoDaVerificacaoDeVinculos),
    );
    await page.goto(ENDERECO_DO_DETALHE);
    const botao = page.getByRole('button', { name: 'Verificar vínculos pendentes', exact: true });
    await tabularAte(page, botao);
    await page.keyboard.press('Enter');
    await expect(botao).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Convocados', exact: true })).toBeFocused();
  });

  test('leva o foco ao título quando o prazo de envio termina com o botão focado', async ({
    page,
  }) => {
    await page.route(
      (url) => url.pathname.endsWith('/convocacoes'),
      (route) => responder(route, 'convocacao-da-chamada', convocados([SITUACOES[2]])),
    );
    await page.goto(ENDERECO_DO_DETALHE);
    const botao = page.getByRole('button', { name: 'Verificar vínculos pendentes', exact: true });
    await tabularAte(page, botao);
    await page.clock.setFixedTime('2027-02-05T12:00:00Z');
    // A tela reconfere o prazo quando a aba volta a ficar visível.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(botao).toHaveCount(0);
    await expect(
      page.getByText('O prazo de envio desta chamada terminou. Não é possível verificar vínculos.'),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Convocados', exact: true })).toBeFocused();
  });

  test('não mostra a coluna nem o comando quando o vínculo não se aplica', async ({ page }) => {
    const situacao: Situacao = {
      codigo: 'NAO_SE_APLICA' as Situacao['codigo'],
      rotulo: 'Não se aplica',
    };
    await page.route(
      (url) => url.pathname.endsWith('/convocacoes'),
      (route) => responder(route, 'convocacao-da-chamada', convocados([situacao])),
    );
    await page.goto(ENDERECO_DO_DETALHE);
    await expect(page.getByRole('cell', { name: '2027-000101', exact: true })).toBeVisible();
    await expect(
      page.getByRole('columnheader', { name: 'Vínculo ativo de graduação' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Verificar vínculos pendentes', exact: true }),
    ).toHaveCount(0);
  });

  test('mostra a proposta antes dos vínculos e reutiliza a leitura ao reabrir o curso', async ({
    page,
  }) => {
    let pedidos = 0;
    let liberar: (() => void) | undefined;
    const espera = new Promise<void>((resolve) => {
      liberar = resolve;
    });
    const resposta: VinculosDaPropostaDto = {
      resumoDaProposta: 'resumo-de-teste',
      convocados: [{ numeroInscricao: '2027-000101', vinculoAtivo: SITUACOES[0] }],
    };
    await page.route(
      (url) => url.pathname.endsWith('/proposta/convocados/vinculo-ativo'),
      async (route) => {
        if (route.request().method() === 'OPTIONS') return responder(route, '', null);
        pedidos += 1;
        await espera;
        await responder(route, 'vinculos-da-proposta', resposta);
      },
    );
    await page.goto(`${ENDERECO_DA_FASE}/nova`);
    const conferir = page.getByRole('button', { name: /Conferir os convocados de MED/ });
    await conferir.click();
    const lista = page.getByRole('table', { name: /Convocados de MED/ });
    await expect(lista.getByRole('rowheader', { name: '2027-000101', exact: true })).toBeVisible();
    await expect(page.getByText('Carregando situações de vínculo.', { exact: true })).toBeVisible();
    await expect(
      lista.getByRole('columnheader', { name: 'Vínculo ativo de graduação' }),
    ).toHaveCount(0);
    liberar?.();
    await expect(lista.getByRole('cell', { name: 'Sem vínculo', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fechar a lista', exact: true }).click();
    await conferir.click();
    await expect(lista.getByRole('cell', { name: 'Sem vínculo', exact: true })).toBeVisible();
    expect(pedidos).toBe(1);
  });

  test('mostra no lugar a recusa de acesso ao vínculo da lista proposta', async ({ page }) => {
    let pedidos = 0;
    await page.route(
      (url) => url.pathname.endsWith('/proposta/convocados/vinculo-ativo'),
      async (route) => {
        if (route.request().method() === 'OPTIONS') return responder(route, '', null);
        pedidos += 1;
        if (pedidos === 1)
          return responder(route, 'vinculos-da-proposta', {
            resumoDaProposta: 'resumo-de-teste',
            convocados: [{ numeroInscricao: '2027-000101', vinculoAtivo: SITUACOES[0] }],
          } satisfies VinculosDaPropostaDto);
        await route.fulfill({
          status: 403,
          headers: CABECALHOS,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            code: 'uniplus.acesso.negado',
            title: 'Sua conta não vê este dado.',
            status: 403,
          }),
        });
      },
    );
    await page.goto(`${ENDERECO_DA_FASE}/nova`);
    await page.getByRole('button', { name: /Conferir os convocados de MED/ }).click();
    const lista = page.getByRole('table', { name: /Convocados de MED/ });
    await expect(celula(lista, 'Sem vínculo')).toBeVisible();
    await page.getByRole('button', { name: 'Consultar vínculos novamente', exact: true }).click();
    await expect(page.getByText('Sua conta não vê este dado.', { exact: true })).toBeVisible();
    await expect(celula(lista, 'Sem vínculo')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /^Convocados de MED/ })).toBeFocused();
    await expect(page).not.toHaveURL(/acesso-negado/);
  });
});
