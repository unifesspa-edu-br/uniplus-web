import { expect, test, type Locator, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import {
  CONFERENCIA_DA_CHAMADA,
  PESSOA_INDEFERIDA,
  PRODUTO_DO_RESULTADO,
} from '../fixtures/resultado-preliminar';
import { conferirTelaEmCadaLargura } from '../support/api-das-publicacoes-da-fase';
import {
  abrirComoQuemPublica,
  CHAMADA,
  LISTA,
  type Leitura,
} from '../support/api-do-resultado-preliminar';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { resetPasswords } from '../support/keycloak-login';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';
import { instalarPreferencia } from '../support/tema';

/** Conferência do resultado preliminar por quem publica pela fase, com a API simulada. */

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

const conferir = (page: Page) =>
  page.getByRole('link', {
    name: `Conferir ${PRODUTO_DO_RESULTADO} da 1ª chamada, fase Habilitação`,
  });
const bancas = (page: Page) => page.getByRole('table', { name: 'Bancas' });
const pessoas = (page: Page) => page.getByRole('table', { name: 'Pessoas' });
const conferirDeNovo = (page: Page) => page.getByRole('button', { name: 'Conferir de novo' });

/** Acessibilidade e largura em 1280, 768 e 320 px, e em 640 px, que é o zoom de 200%. */
async function conferirNasLarguras(page: Page): Promise<void> {
  await conferirTelaEmCadaLargura(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await conferirTelaEmCadaLargura(page);
}

test('da lista se chega à conferência da chamada', async ({ page }) => {
  await abrirComoQuemPublica(page, LISTA);
  const tabela = page.getByRole('table', { name: 'Chamadas com resultado preliminar' });
  await expect(tabela.getByRole('rowheader', { name: 'Habilitação' })).toBeVisible();

  await conferir(page).click();

  await expect(page).toHaveURL(new RegExp(`${CHAMADA}$`));
  await expect(page.getByRole('heading', { level: 1, name: PRODUTO_DO_RESULTADO })).toBeVisible();
});

async function conferirLinhasDasBancas(page: Page): Promise<void> {
  const linha = bancas(page).getByRole('row', { name: /Heteroidentificação 1/ });
  await expect(linha.getByRole('cell')).toHaveText(['12', '10', '2']);
  await expect(page.getByText('Faltam avaliações em: Heteroidentificação 1.')).toBeVisible();
}

test('o leitor de tela acha cada título, tabela e anúncio pelo nome', async ({ page }) => {
  await abrirComoQuemPublica(page, CHAMADA);

  const titulos = ['O que impede publicar', 'Bancas', 'Envio dos documentos'];
  for (const titulo of [...titulos, 'Política de divulgação', 'Pessoas'])
    await expect(page.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
  await expect(page.getByText('A conferência não encontrou impedimento.')).toBeVisible();
  const divulgaveis = page.getByRole('list', { name: 'Dados que o resultado pode mostrar' });
  await expect(divulgaveis.getByRole('listitem')).toHaveText([
    'Nome completo',
    'Número da inscrição',
  ]);
  await conferirLinhasDasBancas(page);
  await expect(pessoas(page).getByRole('rowheader', { name: '2027-000001' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: '1 nesta página.' })).toBeAttached();

  await conferirDeNovo(page).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Conferência atualizada.' }),
  ).toBeAttached();
});

test('o prazo de recurso é dito como previsão', async ({ page }) => {
  await abrirComoQuemPublica(page, CHAMADA);

  await expect(
    page.getByText(
      /Se o resultado fosse publicado agora, o recurso seria aceito a partir de .+ e antes de .+\./,
    ),
  ).toBeVisible();
});

const SEM_ENVIO = 'Não enviaram todos os formulários obrigatórios da chamada:';

for (const semEnvio of [0, 3]) {
  test(`mostra ${semEnvio} em quem não enviou, sem concluir nada da quantidade`, async ({
    page,
  }) => {
    const conferencia = { ...CONFERENCIA_DA_CHAMADA, semEnvio };
    await abrirComoQuemPublica(page, CHAMADA, { conferencia });

    await expect(page.getByRole('listitem').filter({ hasText: SEM_ENVIO })).toHaveText(
      `${SEM_ENVIO} ${semEnvio}`,
    );
    await expect(page.getByText(/só em outra convocação não entra/)).toBeVisible();
  });
}

test('sem o número da inscrição, mostra o resto e diz o que falta', async ({ page }) => {
  const { numeroInscricao, ...semNumero } = PESSOA_INDEFERIDA;
  await abrirComoQuemPublica(page, CHAMADA, { pessoas: [semNumero] });

  await expect(page.getByText('O número de inscrição não é exibido')).toBeVisible();
  await expect(pessoas(page).getByRole('columnheader')).toHaveText(['Participação', 'Análises']);
  await expect(pessoas(page)).toContainText('Documento ilegível');
  await expect(page.getByText(String(numeroInscricao))).toHaveCount(0);
  await conferirNasLarguras(page);
});

test('com os campos opcionais nulos, não escreve nulo nem conclui nada', async ({ page }) => {
  const conferencia = {
    ...CONFERENCIA_DA_CHAMADA,
    semEnvio: null,
    aguardamEncaminhamento: null,
    prazoPrevisto: null,
  };
  const pessoa = { ...PESSOA_INDEFERIDA, numeroInscricao: null };
  await abrirComoQuemPublica(page, CHAMADA, { conferencia, pessoas: [pessoa] });

  await expect(page.getByText(/aparecem depois do fim do envio/)).toBeVisible();
  await expect(page.getByText('Não há prazo previsto para mostrar.')).toBeVisible();
  await expect(pessoas(page).getByRole('columnheader')).toHaveText(['Participação', 'Análises']);
  await expect(page.getByRole('main')).not.toContainText(/\bnull\b/);
  await conferirNasLarguras(page);
});

test('quem não pode ver as pessoas confere as bancas e lê o aviso', async ({ page }) => {
  const conferencia = { ...CONFERENCIA_DA_CHAMADA, contaPodeVerPessoas: false };
  await abrirComoQuemPublica(page, CHAMADA, { conferencia });

  await expect(bancas(page)).toBeVisible();
  await expect(page.getByText('As pessoas desta chamada não são exibidas')).toBeVisible();
  await expect(pessoas(page)).toHaveCount(0);
  await conferirNasLarguras(page);
});

function tituloDoAviso(page: Page, aviso: string): Locator {
  return page
    .getByRole('heading', { name: aviso })
    .or(page.locator('.alert__title', { hasText: aviso }));
}

/** O que o leitor de tela anuncia sozinho; com mais de uma região, a pessoa ouviria o aviso repetido. */
function anunciosDoAviso(page: Page, aviso: string): Locator {
  return page.locator('[role="status"], [role="alert"], [aria-live]').filter({ hasText: aviso });
}

const VAZIAS = [
  { rota: LISTA, cenario: { chamadas: [] }, aviso: 'Nenhuma chamada com resultado preliminar' },
  { rota: CHAMADA, cenario: { pessoas: [] }, aviso: 'Nenhuma pessoa convocada nesta chamada.' },
];

for (const { rota, cenario, aviso } of VAZIAS) {
  test(`diz «${aviso}» com a lista vazia`, async ({ page }) => {
    await abrirComoQuemPublica(page, rota, cenario);

    await expect(tituloDoAviso(page, aviso)).toBeVisible();
    await expect(anunciosDoAviso(page, aviso)).toHaveCount(1);
    await conferirNasLarguras(page);
  });
}

const MOTIVO_DA_RECUSA = 'Quem tem inscrição no processo seletivo não atua nele.';
const LEITURAS: readonly { leitura: Leitura; rota: string }[] = [
  { leitura: 'chamadas', rota: LISTA },
  { leitura: 'conferencia', rota: CHAMADA },
  { leitura: 'pessoas', rota: CHAMADA },
];

for (const { leitura, rota } of LEITURAS) {
  test(`com 403 na leitura de ${leitura}, leva ao acesso negado com o motivo`, async ({ page }) => {
    const recusa = { leitura, status: 403 as const, detalhe: MOTIVO_DA_RECUSA };
    await abrirComoQuemPublica(page, rota, { recusa });

    await expect(page).toHaveURL(/\/acesso-negado$/);
    await expect(page.getByText(MOTIVO_DA_RECUSA)).toBeVisible();
  });
}

const NAO_ENCONTRADAS = [
  {
    leitura: 'chamadas' as const,
    rota: LISTA,
    aviso: 'Processo seletivo não encontrado ou sem permissão neste processo',
  },
  {
    leitura: 'conferencia' as const,
    rota: CHAMADA,
    aviso: 'Resultado não encontrado ou sem permissão nesta fase',
  },
  { leitura: 'pessoas' as const, rota: CHAMADA, aviso: 'Pessoas não disponíveis' },
];

for (const { leitura, rota, aviso } of NAO_ENCONTRADAS) {
  test(`com 404 na leitura de ${leitura}, avisa e não mostra as linhas`, async ({ page }) => {
    const recusa = { leitura, status: 404 as const, detalhe: 'Não encontrado' };
    await abrirComoQuemPublica(page, rota, { recusa });

    await expect(tituloDoAviso(page, aviso)).toBeVisible();
    await expect(anunciosDoAviso(page, aviso)).toHaveCount(1);
    await expect(pessoas(page)).toHaveCount(0);
    await conferirNasLarguras(page);
  });
}

for (const tema of ['light', 'contrast'] as const) {
  test(`lista e conferência atendem à acessibilidade no tema ${tema}`, async ({ page }) => {
    await instalarPreferencia(page, tema);
    await abrirComoQuemPublica(page, LISTA);
    await expect(conferir(page)).toBeVisible();
    await conferirNasLarguras(page);

    await conferir(page).click();
    await expect(pessoas(page)).toBeVisible();
    await conferirNasLarguras(page);
  });
}

async function alcancar(page: Page, alvo: Locator): Promise<void> {
  await tabularAte(page, alvo);
  await conferirFocoVisivel(page);
}

test('pelo teclado, abre a chamada, confere de novo e chega à paginação', async ({ page }) => {
  await abrirComoQuemPublica(page, LISTA, { haOutraPaginaDePessoas: true });
  await expect(conferir(page)).toBeVisible();
  await alcancar(page, conferir(page));
  await page.keyboard.press('Enter');
  await expect(pessoas(page)).toBeVisible();

  await alcancar(page, conferirDeNovo(page));
  await page.keyboard.press('Enter');
  await expect(conferirDeNovo(page)).toBeFocused();
  await expect(pessoas(page)).toBeVisible();

  await alcancar(page, page.getByRole('button', { name: 'Próximo' }));
});
