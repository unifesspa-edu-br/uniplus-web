import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { prepararARevisao } from '../support/api-da-revisao';
import { CAUSA_DA_ESCALA_PENDENTE } from '../support/api-da-publicacao-com-escala-pendente';
import { semViolacaoNemTransbordo } from '../support/medicoes-do-passo';
import { irAoPasso } from '../support/navega-passo';
import {
  conferirOrdem,
  prepararAnexos,
  registrarEstado,
  trocarPeloTeclado,
} from '../support/ordem-dos-anexos';

const RECUSA = {
  type: 'about:blank',
  title: 'O processo tem pendências estruturais',
  status: 422,
  code: 'uniplus.selecao.processo_seletivo.conformidade_insuficiente',
  traceId: 'trace-e2e',
  errors: [CAUSA_DA_ESCALA_PENDENTE],
};

async function conferirIndisponibilidade(botao: Locator, texto: string): Promise<void> {
  await expect(botao).toHaveAttribute('aria-disabled', 'true');
  await expect(botao).toHaveAccessibleDescription(texto);
  await expect(botao).toHaveAttribute('aria-describedby', /.+/);
}

function registrarGravacoes(page: Page): string[] {
  const gravacoes: string[] = [];
  page.on('request', (pedido) => {
    if (pedido.method() === 'PUT' && pedido.url().endsWith('/edital/anexos'))
      gravacoes.push(pedido.url());
  });
  return gravacoes;
}

test.describe('Ordem dos anexos do edital, matriz DS @ds', () => {
  test.beforeEach(async ({ page }, info) => prepararARevisao(page, info.project.name));

  test('troca pelo teclado e mantém o foco', async ({ page }, info) => {
    const envios = await prepararAnexos(page);
    await conferirOrdem(page, ['cronograma.pdf', 'formulario.pdf']);
    await registrarEstado(page, info, 'lista-inicial');
    await trocarPeloTeclado(page, envios);
    expect(envios.lista.map((anexo) => anexo.nomeArquivo)).toEqual([
      'formulario.pdf',
      'cronograma.pdf',
    ]);
    await registrarEstado(page, info, 'ordem-alterada');
    await semViolacaoNemTransbordo(page);
  });

  test('reabre a ordem gravada', async ({ page }, info) => {
    const envios = await prepararAnexos(page);
    await trocarPeloTeclado(page, envios);
    await page.reload();
    await irAoPasso(page, 'Revisão e publicação', info);
    await conferirOrdem(page, ['formulario.pdf', 'cronograma.pdf']);
    expect(envios.lista.map((anexo) => anexo.nomeArquivo)).toEqual([
      'formulario.pdf',
      'cronograma.pdf',
    ]);
    await semViolacaoNemTransbordo(page);
  });

  test('explica os limites e não grava ao acioná-los', async ({ page }) => {
    await prepararAnexos(page);
    const gravacoes = registrarGravacoes(page);
    const primeiro = page.getByRole('button', { name: 'Subir o anexo cronograma.pdf' });
    const ultimo = page.getByRole('button', { name: 'Descer o anexo formulario.pdf' });
    await conferirIndisponibilidade(primeiro, 'Indisponível: é o primeiro anexo.');
    await conferirIndisponibilidade(ultimo, 'Indisponível: é o último anexo.');
    await primeiro.focus();
    await page.keyboard.press('Enter');
    await ultimo.focus();
    await page.keyboard.press('Space');
    await conferirOrdem(page, ['cronograma.pdf', 'formulario.pdf']);
    expect(gravacoes).toEqual([]);
    await semViolacaoNemTransbordo(page);
  });

  test('mantém a ordem e avisa quando a gravação é recusada', async ({ page }, info) => {
    const envios = await prepararAnexos(page);
    const ordemAnterior = envios.lista.map((anexo) => anexo.documentoId);
    await page.route('**/edital/anexos', async (rota) => {
      if (rota.request().method() !== 'PUT') return rota.fallback();
      await rota.fulfill({
        status: 422,
        contentType: 'application/problem+json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(RECUSA),
      });
    });
    await page.getByRole('button', { name: 'Descer o anexo cronograma.pdf' }).click();
    await expect(
      page.getByRole('alert').filter({
        hasText: 'A nova ordem dos anexos não foi guardada e a lista continua como estava.',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('alert').filter({ hasText: 'O processo tem pendências estruturais' }),
    ).toBeVisible();
    await expect(
      page.getByRole('alert').filter({ hasText: 'A escala da nota final não foi declarada.' }),
    ).toBeVisible();
    await conferirOrdem(page, ['cronograma.pdf', 'formulario.pdf']);
    expect(envios.lista.map((anexo) => anexo.documentoId)).toEqual(ordemAnterior);
    await registrarEstado(page, info, 'falha-na-gravacao');
    await semViolacaoNemTransbordo(page);
  });

  test('relê a ordem quando não é possível confirmar a gravação', async ({ page }) => {
    const envios = await prepararAnexos(page);
    await page.route('**/edital/anexos', async (rota) => {
      if (rota.request().method() !== 'PUT') return rota.fallback();
      await rota.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } });
    });
    await page.getByRole('button', { name: 'Descer o anexo cronograma.pdf' }).click();
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'Não foi possível confirmar se a nova ordem foi guardada.' }),
    ).toBeVisible();
    await conferirOrdem(
      page,
      envios.lista.map((anexo) => anexo.nomeArquivo),
    );
  });

  test('não mostra ações de ordem sem permissão de publicar', async ({ page }, info) => {
    await prepararAnexos(page);
    const gravacoes = registrarGravacoes(page);
    await mockPermissoesEfetivas(page, ['selecao:processos:configurar']);
    await page.reload();
    await irAoPasso(page, 'Revisão e publicação', info);
    await expect(page.getByRole('heading', { name: 'Anexos do edital' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Anexos do edital' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(Subir|Descer) o anexo/ })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Nomes dos anexos' })).toHaveCount(0);
    expect(gravacoes).toEqual([]);
    await semViolacaoNemTransbordo(page);
  });
});
