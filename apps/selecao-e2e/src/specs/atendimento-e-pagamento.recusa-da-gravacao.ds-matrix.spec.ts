import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { PROCESSO_PUBLICADO_DA_MEDICINA } from '../fixtures/consulta-da-medicina';
import { instalarApiDaRecusa } from '../support/api-da-recusa-do-atendimento-e-pagamento';
import { conferirCaixaDaRecusa } from '../support/caixa-da-recusa-do-passo';
import { irAoPasso } from '../support/navega-passo';
import { instalarPreferencia, temaDoProject } from '../support/tema';

async function abrir(
  page: Page,
  info: TestInfo,
  passo: string,
  somenteCampo = false,
): Promise<void> {
  await instalarApiDaRecusa(page, somenteCampo);
  await instalarPreferencia(page, temaDoProject(info.project.name));
  await page.goto(`/processo-seletivo/${PROCESSO_PUBLICADO_DA_MEDICINA.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await irAoPasso(page, passo, info);
}

async function conferirRecusa(page: Page, lugar: string): Promise<void> {
  await page.getByRole('button', { name: 'Gravar e avançar' }).click();
  const caixa = page.locator('.step-error');
  await expect(caixa.getByRole('listitem')).toHaveText([
    `${lugar}: Confira o campo. (código campo)`,
    'Confira o processo. (código geral)',
  ]);
  await expect(caixa).not.toContainText('Confira os campos indicados.');
  await conferirCaixaDaRecusa(caixa);
}

test('mostra as causas da recusa no atendimento e no campo', async ({ page }, info) => {
  await abrir(page, info, 'Atend. especial');
  await conferirRecusa(page, 'Condições aceitas');
  await expect(page.getByRole('checkbox', { name: 'Surdez' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.locator('#recusa-condicaoids')).toContainText('Confira o campo.');
});

test('mostra as causas da recusa no pagamento e no campo', async ({ page }, info) => {
  await abrir(page, info, 'Pagamento');
  const campo = page.getByRole('radio', { name: /gratuito/i });
  await campo.check();
  await conferirRecusa(page, 'Cobrança da taxa de inscrição');
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#recusa-cobra')).toContainText('Confira o campo.');
});

async function conferirSomenteCampo(page: Page, lugar: string): Promise<void> {
  await page.getByRole('button', { name: 'Gravar e avançar' }).click();
  const caixa = page.locator('.step-error');
  await expect(caixa.getByRole('listitem')).toHaveText([
    `${lugar}: Confira o campo. (código campo)`,
  ]);
  await expect(caixa).not.toContainText('Confira os campos indicados.');
  await conferirCaixaDaRecusa(caixa);
}

test('mostra a única causa dirigida ao campo do atendimento', async ({ page }, info) => {
  await abrir(page, info, 'Atend. especial', true);
  await conferirSomenteCampo(page, 'Condições aceitas');
  await expect(page.getByRole('checkbox', { name: 'Surdez' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.locator('#recusa-condicaoids')).toContainText('Confira o campo.');
});

test('mostra a única causa dirigida ao campo do pagamento', async ({ page }, info) => {
  await abrir(page, info, 'Pagamento', true);
  const campo = page.getByRole('radio', { name: /gratuito/i });
  await campo.check();
  await conferirSomenteCampo(page, 'Cobrança da taxa de inscrição');
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#recusa-cobra')).toContainText('Confira o campo.');
});
