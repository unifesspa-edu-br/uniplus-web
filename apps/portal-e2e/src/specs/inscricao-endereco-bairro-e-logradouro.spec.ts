import { avancarParaProximaSecao } from '../support/navegacao-das-secoes';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { BRUNA, CAMILA, PERSONA } from '../support/persona-da-inscricao';
import { abrirPendencias } from '../support/pendencias-da-inscricao';
import {
  escolher,
  irParaSecao,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';
import {
  abrirInscricaoComo,
  enviarPeloTeclado,
  tituloDoComprovante,
} from '../support/passos-da-inscricao';

const endereco = (page: Page): Locator =>
  page.getByRole('group', { name: /^Endereço residencial/ });
const parte = (page: Page, nome: string): Locator =>
  endereco(page).getByRole('textbox', { name: new RegExp(`^${nome}`) });

async function prepararInscricao(page: Page): Promise<void> {
  await abrirInscricaoComo(page, CAMILA.usuario);
  await preencherDadosDoCandidato(page, CAMILA);
  await escolher(page, 'Deseja usar nome social', 'Não');
  await preencherEtapasDaInscricao(page);
  await irParaSecao(page, 'Dados do candidato');
}

async function conferirMensagem(campo: Locator, mensagem: string): Promise<void> {
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await expect(campo).toHaveAccessibleDescription(mensagem);
  await expect(campo.locator('..').getByRole('alert').filter({ hasText: mensagem })).toBeVisible();
}

async function conferirEnvioBloqueado(page: Page): Promise<void> {
  let envios = 0;
  const contar = (request: { method(): string; url(): string }): void => {
    if (request.method() === 'POST' && /\/inscricao\/envio$/.test(request.url())) envios++;
  };
  page.on('request', contar);
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('button', { name: 'Enviar inscrição' })).toHaveCount(0);
  await abrirPendencias(page);
  await expect(page.locator('#inscricao-pendencias-lista')).toContainText('Endereço');
  expect(envios).toBe(0);
  page.off('request', contar);
}

async function conferirPendencias(page: Page): Promise<void> {
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('heading', { level: 3, name: /^Dados do candidato/ })).toBeVisible();
  await conferirMensagem(parte(page, 'Bairro'), 'Informe o bairro.');
  await conferirMensagem(
    parte(page, 'Logradouro'),
    'Informe o logradouro (rua, avenida ou similar).',
  );
  await expect(parte(page, 'Bairro')).toBeFocused();
  await conferirEnvioBloqueado(page);
}

async function salvarEReabrir(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.')).toBeVisible();
  await page.reload();
  await irParaSecao(page, 'Dados do candidato');
  await expect(parte(page, 'Bairro')).toHaveValue(/^\s*$/);
  await expect(parte(page, 'Logradouro')).toHaveValue(/^\s*$/);
}

async function conferirAusenciasSeparadas(page: Page): Promise<void> {
  await parte(page, 'Bairro').fill('Bairro Exemplo');
  await conferirEnvioBloqueado(page);
  await conferirMensagem(
    parte(page, 'Logradouro'),
    'Informe o logradouro (rua, avenida ou similar).',
  );
  await parte(page, 'Logradouro').fill('Rua Exemplo');
  await parte(page, 'Bairro').fill('   ');
  await conferirEnvioBloqueado(page);
  await conferirMensagem(parte(page, 'Bairro'), 'Informe o bairro.');
}

async function buscarCep(page: Page): Promise<void> {
  await irParaSecao(page, 'Dados do candidato');
  const grupo = endereco(page);
  if (await grupo.getByRole('button', { name: 'Trocar CEP' }).isVisible()) {
    await grupo.getByRole('button', { name: 'Trocar CEP' }).click();
  }
  await grupo.getByRole('textbox', { name: 'CEP' }).fill(PERSONA.cep);
  await grupo.getByRole('button', { name: 'Buscar CEP' }).click();
  await expect(grupo.getByRole('textbox', { name: 'Cidade' })).toHaveValue(PERSONA.cidade);
}

async function conferirEdicao(page: Page, nome: string, valor: string): Promise<void> {
  const campo = parte(page, nome);
  await expect(campo).toHaveAttribute('aria-required', 'true');
  await expect(campo).toBeEditable();
  await expect(campo).not.toHaveValue('');
  await campo.fill(valor);
}

async function prepararSemNumero(page: Page): Promise<void> {
  await abrirInscricaoComo(page, BRUNA.usuario);
  await preencherDadosDoCandidato(page, BRUNA);
  await escolher(page, 'Deseja usar nome social', 'Não');
  await parte(page, 'Bairro').fill('Bairro Exemplo');
  await parte(page, 'Logradouro').fill('Rua Exemplo');
  await parte(page, 'Número').fill('');
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('heading', { level: 3, name: /^Dados do candidato/ })).toBeHidden();
}

test.describe('Endereço da inscrição', () => {
  test.setTimeout(180_000);

  test('recusa bairro e logradouro em branco e permite salvar rascunho', async ({ page }) => {
    await prepararInscricao(page);
    await expect(page.getByRole('button', { name: 'Enviar inscrição' })).toHaveCount(0);
    await parte(page, 'Bairro').fill('');
    await parte(page, 'Logradouro').fill('   ');
    await abrirPendencias(page);
    await expect(page.locator('#inscricao-pendencias-lista')).toContainText('Endereço');
    await conferirPendencias(page);
    const resultado = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
    expect(resultado.violations).toEqual([]);
    await salvarEReabrir(page);
    await conferirPendencias(page);
    await conferirAusenciasSeparadas(page);
  });

  test('mantém bairro e logradouro editáveis após a busca do CEP', async ({ page }) => {
    await abrirInscricaoComo(page, 'betina.neves');
    await buscarCep(page);
    await conferirEdicao(page, 'Bairro', 'Bairro Novo');
    await expect(parte(page, 'Bairro')).toHaveValue('Bairro Novo');
    await conferirEdicao(page, 'Logradouro', 'Rua Nova');
    await expect(parte(page, 'Bairro')).toHaveValue('Bairro Novo');
    await expect(parte(page, 'Logradouro')).toHaveValue('Rua Nova');
  });

  test('aceita endereço sem número e conclui a inscrição', async ({ page }) => {
    await prepararSemNumero(page);
    await preencherEtapasDaInscricao(page);
    await enviarPeloTeclado(page);
    await expect(tituloDoComprovante(page)).toBeVisible();
  });
});
