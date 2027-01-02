import { expect, test, type Locator, type Page } from '@playwright/test';
import type { DecisaoPublicadaDto } from '@uniplus/shared-data/selecao';
import { horizontalOverflow, runAxeWcagAA, type JsonDaApi } from '@uniplus/shared-e2e';
import {
  decisao,
  novaApiDoRecurso,
  simularRecurso,
  type ApiDoRecurso,
} from '../support/recurso-api-simulada';
import { abrirInscricoes, conferirTextoProtegido } from '../support/recurso-na-tela';

const ESPERA = 'A decisão do recurso aparece aqui depois da publicação do resultado definitivo.';
const JUSTIFICATIVA = 'A documentação foi analisada.\n\nO critério permanece não atendido.';
// Com expressão regular, a comparação não junta as quebras de linha.
const COM_OS_PARAGRAFOS = /foi analisada\.\n\nO critério permanece não atendido\./;
const INDEFERIDA: JsonDaApi<DecisaoPublicadaDto> = {
  decisao,
  resultado: { codigo: 'INDEFERIDO', rotulo: 'Indeferido' },
  motivo: {
    codigo: 'CRITERIO_NAO_ATENDIDO',
    descricao: 'Critério não atendido',
    itensDoEdital: ['item 2.1', 'item 3.2'],
  },
  justificativa: JUSTIFICATIVA,
  banca: { codigo: 'CLASSIFICACAO', nome: 'Banca de classificação' },
  unidadeResponsavel: 'Unidade de exemplo',
  publicadaEm: '2027-01-27T14:05:09Z',
};
const DEFERIDA: JsonDaApi<DecisaoPublicadaDto> = {
  ...INDEFERIDA,
  resultado: { codigo: 'DEFERIDO', rotulo: 'Deferido' },
  motivo: null,
};
const NOTA_DA_ETAPA = {
  decisao: {
    ...decisao,
    tipoFaseOrigemId: null,
    etapaProcessoId: '0199e000-0000-7000-8000-0000000026c2',
    tipoDeDecisao: 'NOTA_DA_ETAPA',
  },
  descricao: 'Nota da etapa',
  lugar: 'Prova objetiva',
  contestada: true,
};

function apiEmConsulta(publicadas: JsonDaApi<DecisaoPublicadaDto>[] = []): ApiDoRecurso {
  return {
    ...novaApiDoRecurso(),
    apresentado: true,
    prazoEncerrado: true,
    decisoesPublicadas: publicadas,
  };
}

async function abrir(page: Page, api: ApiDoRecurso): Promise<Locator> {
  await simularRecurso(page, api);
  await abrirInscricoes(page);
  await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
  await page.getByRole('link', { name: /^Ver recurso ?: .+$/ }).click();
  const secao = page.locator('ptl-decisao-do-recurso');
  await expect(secao.getByRole('heading', { name: 'Decisão do recurso' })).toBeVisible();
  return secao;
}

async function conferirAcessibilidade(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toEqual([]);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
}

async function conferirJustificativa(page: Page, secao: Locator): Promise<void> {
  const justificativa = secao.getByRole('definition').filter({ hasText: 'A documentação' });
  await expect(justificativa).toBeVisible();
  await expect(justificativa).toHaveText(COM_OS_PARAGRAFOS, { useInnerText: true });
  await page.emulateMedia({ media: 'print' });
  await expect(justificativa).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
}

async function conferirQueOComprovanteNaoTemADecisao(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Ver comprovante e versões enviadas' }).click();
  await expect(page.getByRole('button', { name: 'Imprimir comprovante' })).toBeVisible();
  await expect(page.getByText('Decisão do recurso')).toHaveCount(0);
  await expect(page.getByText('A documentação foi analisada.')).toHaveCount(0);
}

for (const largura of [1280, 320]) {
  test.describe(`decisão do recurso em ${largura} pixels`, () => {
    test.use({ viewport: { width: largura, height: 720 } });

    test('mostra o indeferimento só na tela do recurso, como texto protegido', async ({ page }) => {
      const mensagensDoConsole: string[] = [];
      page.on('console', (mensagem) => mensagensDoConsole.push(mensagem.text()));
      const secao = await abrir(page, apiEmConsulta([INDEFERIDA]));
      await expect(secao.getByText('Indeferido', { exact: true })).toBeVisible();
      await expect(secao.getByText('Critério não atendido', { exact: true })).toBeVisible();
      await expect(secao.getByRole('listitem')).toHaveText(['item 2.1', 'item 3.2']);
      await expect(secao.getByText(/quem decidiu|decisor|votos?|placar/i)).toHaveCount(0);
      await conferirJustificativa(page, secao);
      await conferirTextoProtegido(page, 'A documentação foi analisada.');
      expect(await page.title()).not.toContain('A documentação');
      await conferirAcessibilidade(page);
      await conferirQueOComprovanteNaoTemADecisao(page);
      expect(mensagensDoConsole.join('\n')).not.toContain('A documentação');
    });

    test('mostra o deferimento sem rótulo de motivo nem texto de espera', async ({ page }) => {
      const secao = await abrir(page, apiEmConsulta([DEFERIDA]));
      await expect(secao.getByText('Deferido', { exact: true })).toBeVisible();
      await expect(secao.getByText('Motivo', { exact: true })).toHaveCount(0);
      await expect(secao.getByText(ESPERA)).toHaveCount(0);
      await conferirAcessibilidade(page);
    });

    test('antes da publicação, não diz nem sugere que o recurso foi julgado', async ({ page }) => {
      const secao = await abrir(page, apiEmConsulta());
      await expect(secao.getByText(ESPERA)).toBeVisible();
      const recurso = page.locator('ptl-recurso-page');
      await expect(recurso.getByText(/julgad|em julgamento/i)).toHaveCount(0);
      await conferirAcessibilidade(page);
    });

    test('mostra a publicada e a espera na outra decisão contestada', async ({ page }) => {
      const api = apiEmConsulta([DEFERIDA]);
      api.decisoesContestaveis.push(NOTA_DA_ETAPA);
      const secao = await abrir(page, api);
      await expect(secao.getByRole('heading', { level: 3 })).toHaveText([
        'Classificação (Resultado Final)',
        'Nota da etapa (Prova objetiva)',
      ]);
      await expect(secao.getByText('Deferido', { exact: true })).toBeVisible();
      await expect(secao.getByText(ESPERA)).toHaveCount(1);
      await conferirAcessibilidade(page);
    });

    test('na falha, mantém o comprovante e tenta de novo pelo teclado', async ({ page }) => {
      const api = { ...apiEmConsulta(), falhaDaConsulta: true };
      const secao = await abrir(page, api);
      const tentar = secao.getByRole('button', { name: 'Tentar novamente' });
      const comprovante = page.getByRole('link', { name: 'Ver comprovante e versões enviadas' });
      await expect(tentar).toBeVisible();
      await expect(comprovante).toBeVisible();
      await expect(secao.getByText(ESPERA)).toHaveCount(0);
      await conferirAcessibilidade(page);
      api.falhaDaConsulta = false;
      await comprovante.focus();
      await page.keyboard.press('Tab');
      await expect(tentar).toBeFocused();
      await expect(tentar).not.toHaveAttribute('aria-disabled', 'true');
      await page.keyboard.press('Enter');
      await expect(secao.getByText(ESPERA)).toBeVisible();
      await expect(secao.getByRole('heading', { name: 'Decisão do recurso' })).toBeFocused();
    });
  });
}
