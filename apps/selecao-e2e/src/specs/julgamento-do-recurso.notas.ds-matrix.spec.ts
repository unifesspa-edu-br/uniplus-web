import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { LISTA, ServidorDoJulgamento } from '../support/api-do-julgamento-de-recurso';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

function prepararNotaAtual(servidor: ServidorDoJulgamento): void {
  const resultado = servidor.conteudo.resultadoContestado;
  const curso = resultado?.cursos?.[0];
  const edicao = curso?.edicoes?.[0];
  if (!resultado || !curso || !edicao) throw new Error('Resultado contestado incompleto.');
  servidor.edicoesDoEnemQueAceitamNota = [{ codigo: '2025', exigeAsCincoAreas: false }];
  servidor.conteudo = {
    ...servidor.conteudo,
    resultadoContestado: {
      ...resultado,
      cursos: [
        {
          ...curso,
          edicoes: [
            {
              ...edicao,
              notasDasAreas: [
                { area: { codigo: 'REDACAO', rotulo: 'Redação' }, nota: 600, presente: true },
              ],
            },
          ],
        },
      ],
    },
  };
}

async function chegarComTab(page: Page, destino: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    if (await destino.evaluate((elemento) => elemento === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Não foi possível alcançar o controle pelo teclado.');
}

async function preencherNota(page: Page): Promise<void> {
  await chegarComTab(page, page.getByRole('button', { name: 'Acrescentar nota' }));
  await page.keyboard.press('Enter');
  await chegarComTab(page, page.getByLabel('Edição', { exact: true }));
  await page.keyboard.press('ArrowDown');
  await chegarComTab(page, page.getByLabel('Área', { exact: true }));
  await page.keyboard.press('ArrowDown');
  await chegarComTab(page, page.getByLabel('Situação', { exact: true }));
  await expect(page.getByLabel('Situação', { exact: true })).toHaveValue('PRESENTE');
  await chegarComTab(page, page.getByLabel('Nota', { exact: true }));
  await page.keyboard.type('650,5');
  await chegarComTab(page, page.getByRole('button', { name: 'Registrar proposta' }));
  await page.keyboard.press('Enter');
}

async function conferirRecusa(page: Page, servidor: ServidorDoJulgamento): Promise<void> {
  const nota = page.getByLabel('Nota', { exact: true });
  await expect(nota).toHaveAttribute('aria-invalid', 'true');
  await expect(nota).toHaveAttribute('aria-describedby', 'erro-nota-0');
  await expect(page.locator('#erro-nota-0')).toContainText('Confira a nota informada.');
  expect(servidor.pedidos[0].corpo).toEqual({
    notas: [{ edicaoCodigo: '2025', areaCodigo: 'REDACAO', situacao: 'PRESENTE', nota: 650.5 }],
  });
  expect(await transbordo(page)).toBe(false);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
}

async function registrarProposta(page: Page, servidor: ServidorDoJulgamento): Promise<void> {
  servidor.recusarNota = false;
  const registrar = page.getByRole('button', { name: 'Registrar proposta' });
  await expect(registrar).toBeEnabled();
  await chegarComTab(page, registrar);
  await page.keyboard.press('Enter');
  await expect(page.locator('sel-proposta .nota-corrigida')).toContainText(
    '2025 — Redação — Nota atual: 600 (Presente) — Nota proposta: 650,5 (Presente)',
  );
  await expect(
    page
      .locator('sel-proposta')
      .getByText('A classificação só muda depois de um novo cálculo.')
      .first(),
  ).toBeVisible();
  expect(servidor.pedidos[1].corpo).toEqual(servidor.pedidos[0].corpo);
  expect(await transbordo(page)).toBe(false);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
}

function registrarEnderecos(page: Page): string[] {
  const enderecos: string[] = [];
  page.on('framenavigated', (quadro) => {
    if (quadro === page.mainFrame()) enderecos.push(quadro.url());
  });
  return enderecos;
}

test.describe('Notas do julgamento do recurso — matriz DS', () => {
  test.beforeEach(async ({ page }, info) => {
    await instalarPreferencia(page, temaDoProject(info.project.name));
  });

  test('registra nota corrigida e mostra a recusa junto ao campo', async ({ page }) => {
    const servidor = new ServidorDoJulgamento();
    const enderecos = registrarEnderecos(page);
    prepararNotaAtual(servidor);
    servidor.recusarNota = true;
    await servidor.instalar(page);
    await page.goto(LISTA);
    await page.getByRole('link', { name: 'Inscrição 12345' }).click();
    await preencherNota(page);
    await conferirRecusa(page, servidor);
    await registrarProposta(page, servidor);
    expect(
      [...enderecos, page.url()].every(
        (endereco) => !/2025|REDACAO|PRESENTE|600|650/i.test(endereco),
      ),
    ).toBe(true);
  });
});
