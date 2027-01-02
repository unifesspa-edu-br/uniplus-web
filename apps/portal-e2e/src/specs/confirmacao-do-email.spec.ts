import { expect, test, type Page } from '@playwright/test';
import {
  abrirConfirmacao,
  CODIGO,
  ENDERECO,
  FormularioComConfirmacao,
  MENSAGEM_CODIGO,
} from '../support/confirmacao-do-email-simulada';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  irAUltimaSecao,
  prepararAparelho,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';

const DATA = '2027-02-03T15:00:00Z';
const endereco = (page: Page) => page.getByRole('textbox', { name: 'E-mail para a entrevista' });
const codigo = (page: Page) => page.getByRole('textbox', { name: 'Código de confirmação' });
const botao = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true });

async function abrir(page: Page, guardado = new FormularioComConfirmacao()): Promise<void> {
  await prepararAparelho(page, DATA);
  await abrirConfirmacao(page, guardado);
}

async function pedir(page: Page): Promise<void> {
  await botao(page, 'Pedir código').click();
  await expect(codigo(page)).toBeVisible();
}

async function confirmar(page: Page): Promise<void> {
  await pedir(page);
  await codigo(page).fill(CODIGO);
  await botao(page, 'Confirmar código').click();
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();
}

test('confirma o endereço sugerido com o código', async ({ page }) => {
  await abrir(page);
  await expect(endereco(page)).toHaveValue(ENDERECO);
  await expect(page.getByText('Situação: Aguardando confirmação')).toBeVisible();
  await pedir(page);
  await conferirAcessibilidadeELargura(page);
  await codigo(page).fill(CODIGO);
  await botao(page, 'Confirmar código').click();
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();
});

test('mostra o pedido de código e o manual e mantém a acessibilidade em 320 px', async ({
  page,
}) => {
  await abrir(page);
  await expect(page.locator('insc-confirmacao-do-email').getByRole('button')).toHaveText([
    'Pedir código',
    'Como criar uma conta Gmail',
  ]);
  await conferirAcessibilidadeELargura(page);
});

test('abre e fecha o manual pelo teclado sem perder o endereço digitado', async ({ page }) => {
  await abrir(page);
  await endereco(page).fill('novo.teste@gmail.com');
  const manual = botao(page, 'Como criar uma conta Gmail');
  await avancarComTabAte(page, manual);
  await page.keyboard.press('Enter');
  await expect(manual).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('heading', { name: 'Criar a conta' })).toBeVisible();
  const trecho = page.locator('insc-confirmacao-do-email');
  await expect(trecho.locator('ol')).toHaveCount(2);
  await expect(trecho.locator('ul')).toHaveCount(1);
  await expect(manual).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(manual).toHaveAttribute('aria-expanded', 'false');
  await expect(endereco(page)).toHaveValue('novo.teste@gmail.com');
  await page.keyboard.press('Enter');
  await expect(manual).toHaveAttribute('aria-expanded', 'true');
  await conferirAcessibilidadeELargura(page);
});

test('ao recarregar, permite digitar o código e mostra os segundos recebidos', async ({ page }) => {
  const guardado = new FormularioComConfirmacao();
  await abrir(page, guardado);
  await pedir(page);
  guardado.confirmacao = {
    ...guardado.confirmacao,
    ultimoPedido: {
      endereco: ENDERECO,
      confirmado: false,
      venceEm: '2027-02-03T15:15:00Z',
      segundosParaVencer: 123,
      tentativasRestantes: 5,
    },
    segundosParaNovoCodigo: 45,
  };
  await page.reload();
  await expect(page.getByText('Validade do código: 2 min 3 s.')).toBeVisible();
  await expect(page.getByText('Aguarde 45 s para pedir outro código.')).toBeVisible();
  await codigo(page).fill(CODIGO);
  await expect(codigo(page)).toHaveValue(CODIGO);
});

test('recusa outro domínio junto ao campo', async ({ page }) => {
  await abrir(page);
  await endereco(page).fill('helena.exemplo@example.org');
  await endereco(page).blur();
  await expect(
    page.getByText(
      'Informe um endereço do Gmail, terminado em @gmail.com. Se você não tem, crie uma conta Gmail.',
    ),
  ).toBeVisible();
  await expect(endereco(page)).toHaveAttribute('aria-invalid', 'true');
});

test('mostra a recusa do código vencido e mantém o endereço', async ({ page }) => {
  const guardado = new FormularioComConfirmacao();
  guardado.recusarCodigo = true;
  await abrir(page, guardado);
  await pedir(page);
  await codigo(page).fill(CODIGO);
  await botao(page, 'Confirmar código').click();
  await expect(page.getByText(MENSAGEM_CODIGO)).toBeVisible();
  await expect(codigo(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(endereco(page)).toHaveValue(ENDERECO);
  await expect(page.getByText('Situação: Aguardando confirmação')).toBeVisible();
  await conferirAcessibilidadeELargura(page);
});

test('mostra as duas recusas na ordem recebida', async ({ page }) => {
  const guardado = new FormularioComConfirmacao();
  guardado.recusarCodigoComDuasCausas = true;
  await abrir(page, guardado);
  await pedir(page);
  await codigo(page).fill(CODIGO);
  await botao(page, 'Confirmar código').click();
  const recusas = page.locator('insc-confirmacao-do-email .field__error p');
  await expect(recusas).toHaveText([MENSAGEM_CODIGO, 'O código venceu.', 'Confira o código.']);
});

test('trocar o endereço confirmado volta a pedir confirmação', async ({ page }) => {
  await abrir(page);
  await confirmar(page);
  await endereco(page).fill('outro.exemplo@gmail.com');
  await expect(page.getByText('Situação: Aguardando confirmação')).toBeVisible();
  await pedir(page);
  await expect(codigo(page)).toBeVisible();
});

test('não mostra a confirmação quando o formulário não tem o item', async ({ page }) => {
  const guardado = new FormularioComConfirmacao();
  guardado.comItem = false;
  await abrir(page, guardado);
  await expect(endereco(page)).toHaveCount(0);
  await expect(botao(page, 'Pedir código')).toHaveCount(0);
  await expect(codigo(page)).toHaveCount(0);
});

async function enviarSemConfirmacao(page: Page, guardado: FormularioComConfirmacao): Promise<void> {
  await irAUltimaSecao(page);
  await respostaFinal(page).fill('Resposta de exemplo');
  await botao(page, 'Enviar formulário').click();
  await expect(page.getByRole('group', { name: 'Resultado do envio' })).toContainText(
    'Recebemos o seu formulário',
  );
  expect(guardado.enviados).toHaveLength(1);
}

test('indisponível: permite enviar sem confirmação', async ({ page }) => {
  const guardado = new FormularioComConfirmacao('INDISPONIVEL');
  await abrir(page, guardado);
  await expect(page.getByText(/A confirmação do endereço está indisponível/)).toBeVisible();
  await expect(botao(page, 'Pedir código')).toHaveCount(0);
  await enviarSemConfirmacao(page, guardado);
});

test('opcional: permite enviar sem confirmação', async ({ page }) => {
  const guardado = new FormularioComConfirmacao('OPCIONAL');
  await abrir(page, guardado);
  await expect(botao(page, 'Pedir código')).toBeVisible();
  await enviarSemConfirmacao(page, guardado);
});

test('aceita colar o código e mantém dados fora da URL, armazenamento e console', async ({
  page,
}) => {
  const mensagens: string[] = [];
  page.on('console', (mensagem) => mensagens.push(mensagem.text()));
  await abrir(page);
  await pedir(page);
  await codigo(page).fill(CODIGO);
  await codigo(page).press('ControlOrMeta+A');
  await codigo(page).press('ControlOrMeta+C');
  await codigo(page).fill('');
  await codigo(page).focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(codigo(page)).toHaveValue(CODIGO);
  await botao(page, 'Confirmar código').click();
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();
  const armazenamento = await page.evaluate(() => JSON.stringify({ localStorage, sessionStorage }));
  for (const valor of [ENDERECO, CODIGO]) {
    expect(page.url()).not.toContain(valor);
    expect(armazenamento).not.toContain(valor);
    expect(mensagens.join('\n')).not.toContain(valor);
  }
});

test('confirma pelo teclado em 320 px e zoom de 200%', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => {
    document.body.style.zoom = '2';
  });
  await avancarComTabAte(page, endereco(page));
  await avancarComTabAte(page, botao(page, 'Pedir código'));
  await page.keyboard.press('Enter');
  await expect(codigo(page)).toBeVisible();
  await avancarComTabAte(page, codigo(page));
  await page.keyboard.type(CODIGO);
  await avancarComTabAte(page, botao(page, 'Confirmar código'));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();
  await conferirAcessibilidadeELargura(page);
});
